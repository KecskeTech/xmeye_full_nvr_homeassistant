"""Async client for the Xiongmai DVRIP ("Sofia") protocol, port 34567.

Only what is needed to list and download recordings. Verified against an
NBD88X16S-KL-V3 NVR (firmware V4.03.R11), see NOTES.md.
"""

from __future__ import annotations

import asyncio
import base64
import binascii
import contextlib
import hashlib
import json
import logging
import re
import secrets
import struct
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from cryptography.hazmat.primitives import padding as symmetric_padding
from cryptography.hazmat.primitives.asymmetric import padding as asymmetric_padding
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

_LOGGER = logging.getLogger(__name__)

HEADER = struct.Struct("<BB2xIIBBHI")
PRELOGIN_AES_KEY = b"dashoiahfarqdasr"
RSA_CLAIM_SESSION = 0x0001869F
RSA_CLAIM_TOTAL_PKT = 0x63

MSG_LOGIN = 1000
MSG_KEEPALIVE = 1006
MSG_INFO = 1020
MSG_CONFIG_SET = 1040
MSG_CONFIG_GET = 1042
MSG_CHANNEL_TITLE = 1048
MSG_PLAYBACK = 1420
MSG_PLAYBACK_CLAIM = 1424
MSG_MONITOR = 1410
MSG_MONITOR_DATA = 1412
MSG_MONITOR_CLAIM = 1413
MSG_PLAYBACK_DATA = 1422
MSG_DOWNLOAD_DATA = 1426
MSG_FILE_QUERY = 1440
MSG_CALENDAR = 1446
MSG_LOG_QUERY = 1442
MEDIA_MESSAGE_IDS = (MSG_MONITOR_DATA, MSG_PLAYBACK_DATA, MSG_DOWNLOAD_DATA)

RET_OK = (100, 515)
RET_NO_FILES = (109, 119)
RET_BAD_PASSWORD = (203, 205, 206)

TIME_FORMAT = "%Y-%m-%d %H:%M:%S"
FILE_PAGE = 64
TIMEOUT = 10
KEYFRAME_WAIT = 4  # s
SOFIA_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

# Recording kinds from the "[X]" tag in file names.
KINDS = {"R": "regular", "M": "motion", "A": "alarm", "H": "manual"}
_KIND_RE = re.compile(r"\[([A-Z])\]")


class DVRIPError(Exception):
    """Protocol or connection error."""


class DVRIPAuthError(DVRIPError):
    """Wrong user name or password."""


class DVRIPProtocolError(DVRIPError):
    """Malformed or unsupported protocol data."""


def sofia_hash(password: str) -> str:
    digest = hashlib.md5(password.encode()).digest()
    return "".join(
        SOFIA_CHARS[(digest[i] + digest[i + 1]) % 62] for i in range(0, 16, 2)
    )


def _hex(value: Any) -> int:
    if isinstance(value, int):
        return value
    return int(str(value), 16)


def _aes_encrypt_base64(payload: bytes, key: bytes) -> bytes:
    padder = symmetric_padding.PKCS7(algorithms.AES.block_size).padder()
    padded = padder.update(payload) + padder.finalize()
    encryptor = Cipher(algorithms.AES(key), modes.CBC(b"\0" * 16)).encryptor()
    return base64.b64encode(encryptor.update(padded) + encryptor.finalize())


def _aes_decrypt_base64(payload: bytes, key: bytes) -> bytes:
    encoded = payload.strip(b"\0\r\n\t ")
    try:
        ciphertext = base64.b64decode(encoded, validate=True)
        if not ciphertext or len(ciphertext) % 16:
            raise ValueError("invalid AES ciphertext length")
        decryptor = Cipher(algorithms.AES(key), modes.CBC(b"\0" * 16)).decryptor()
        padded = decryptor.update(ciphertext) + decryptor.finalize()
        unpadder = symmetric_padding.PKCS7(algorithms.AES.block_size).unpadder()
        try:
            return unpadder.update(padded) + unpadder.finalize()
        except ValueError:
            return padded.rstrip(b"\0\r\n ")
    except (binascii.Error, ValueError) as err:
        raise DVRIPProtocolError("Invalid AES-encrypted DVRIP payload") from err


def _decrypt_aes_or_plain_json(payload: bytes, key: bytes) -> bytes:
    if payload.lstrip(b"\0\r\n\t ").startswith(b"{"):
        return payload
    return _aes_decrypt_base64(payload, key)


def _decode_claim(packet: tuple[int, bytes]) -> dict[str, Any]:
    try:
        plaintext = _decrypt_aes_or_plain_json(packet[1], PRELOGIN_AES_KEY)
        value = json.loads(plaintext.decode("utf-8").rstrip("\0\n"))
    except (UnicodeDecodeError, json.JSONDecodeError) as err:
        raise DVRIPProtocolError("Invalid JSON in RSA login claim response") from err
    if not isinstance(value, dict):
        raise DVRIPProtocolError("Expected an object in RSA login claim response")
    return value


def _parse_rsa_public_key(value: str) -> rsa.RSAPublicKey:
    try:
        modulus_hex, exponent_hex = value.strip().split(",")
        modulus = int(modulus_hex.removeprefix("0x"), 16)
        exponent = int(exponent_hex.removeprefix("0x"), 16)
        return rsa.RSAPublicNumbers(exponent, modulus).public_key()
    except (AttributeError, ValueError, TypeError) as err:
        raise DVRIPProtocolError("Invalid RSA public key in login claim") from err


def _rsa_encrypt_hex(public_key: rsa.RSAPublicKey, value: str) -> str:
    return public_key.encrypt(
        value.encode("utf-8"), asymmetric_padding.PKCS1v15()
    ).hex().upper()


def _parse_not_encrypt_msg_ids(value: Any) -> frozenset[int]:
    if value is None:
        return frozenset()
    if not isinstance(value, list):
        raise DVRIPProtocolError("Invalid NotEncryptMsgID in login response")
    try:
        values = []
        for item in value:
            if isinstance(item, bool) or not isinstance(item, str | int):
                raise ValueError("message id must be a string or integer")
            values.append(
                int(item, 16 if item.lower().startswith("0x") else 10)
                if isinstance(item, str)
                else item
            )
        return frozenset(values)
    except (AttributeError, TypeError, ValueError) as err:
        raise DVRIPProtocolError("Invalid NotEncryptMsgID in login response") from err


@dataclass(frozen=True)
class Recording:
    """One file on the NVR disk."""

    channel: int  # 0-based
    begin: datetime
    end: datetime
    file_name: str
    size_kb: int

    @property
    def duration(self) -> int:
        return max(0, int((self.end - self.begin).total_seconds()))

    @property
    def kind(self) -> str:
        match = _KIND_RE.search(self.file_name)
        return KINDS.get(match.group(1), "regular") if match else "regular"

    @classmethod
    def from_json(cls, channel: int, item: dict[str, Any]) -> Recording:
        return cls(
            channel=channel,
            begin=_time(item["BeginTime"]),
            end=_time(item["EndTime"]),
            file_name=item["FileName"],
            size_kb=_hex(item.get("FileLength", 0)),
        )


def _time(text: str) -> datetime:
    """A day has thousands of files, and strptime is ~50 times slower."""
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        return datetime.strptime(text, TIME_FORMAT)


class Connection:
    """One TCP connection: DVRIP framing only."""

    def __init__(
        self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter
    ) -> None:
        self._reader = reader
        self._writer = writer
        self.session = 0
        self._seq = 0
        self.communicate_key: str | None = None
        self.data_use_aes = False
        self.not_encrypt_msg_ids: frozenset[int] = frozenset()

    @classmethod
    async def open(cls, host: str, port: int) -> Connection:
        try:
            reader, writer = await asyncio.wait_for(
                asyncio.open_connection(host, port), TIMEOUT
            )
        except (OSError, TimeoutError) as err:
            raise DVRIPError(f"cannot connect to {host}:{port}: {err}") from err
        return cls(reader, writer)

    async def send(
        self,
        msg_id: int,
        payload: dict[str, Any] | bytes | None,
        *,
        session: int | None = None,
        channel: int = 1,
        total_pkt: int = 0,
    ) -> None:
        body = b""
        if payload is not None:
            packet_session = self.session if session is None else session
            if packet_session and isinstance(payload, dict) and "SessionID" not in payload:
                payload = {**payload, "SessionID": f"0x{packet_session:08X}"}
            if isinstance(payload, bytes):
                body = payload
            else:
                body = json.dumps(payload, separators=(",", ":")).encode()
                if (
                    self.data_use_aes
                    and self.communicate_key is not None
                    and msg_id not in self.not_encrypt_msg_ids
                ):
                    body = _aes_encrypt_base64(body, self.communicate_key.encode("ascii")) + b"\0"
                    channel = 1
                else:
                    body += b"\n\0"
        packet_session = self.session if session is None else session
        header = HEADER.pack(
            0xFF, channel, packet_session, self._seq, total_pkt, 0, msg_id, len(body)
        )
        self._seq += 1
        self._writer.write(header + body)
        await self._writer.drain()

    async def read(self, timeout: float = TIMEOUT) -> tuple[int, bytes]:
        try:
            header = await asyncio.wait_for(self._reader.readexactly(20), timeout)
            magic, _, session, _, _, _, msg_id, length = HEADER.unpack(header)
            if magic != 0xFF:
                raise DVRIPError(f"bad packet header {header.hex()}")
            body = await asyncio.wait_for(self._reader.readexactly(length), timeout)
        except (OSError, TimeoutError, asyncio.IncompleteReadError) as err:
            raise DVRIPError(f"read failed: {err!r}") from err
        if session:
            self.session = session
        if (
            self.communicate_key is not None
            and msg_id not in self.not_encrypt_msg_ids
            and msg_id not in MEDIA_MESSAGE_IDS
        ):
            body = _decrypt_aes_or_plain_json(body, self.communicate_key.encode("ascii"))
        return msg_id, body

    async def request(
        self,
        msg_id: int,
        payload: dict[str, Any] | bytes | None,
        *,
        session: int | None = None,
        channel: int = 1,
        total_pkt: int = 0,
    ) -> dict[str, Any]:
        """Send and wait for the reply (reply id = request id + 1)."""
        await self.send(msg_id, payload, session=session, channel=channel, total_pkt=total_pkt)
        while True:
            reply_id, body = await self.read()
            if reply_id == msg_id + 1:
                break
            _LOGGER.debug("Ignoring message %s while waiting for %s", reply_id, msg_id + 1)
        text = body.rstrip(b"\n\0").decode("utf-8", "replace")
        try:
            return json.loads(text)
        except ValueError as err:
            raise DVRIPError(f"bad JSON reply to {msg_id}: {text[:200]}") from err

    async def login(
        self, username: str, password: str, *, prefer_rsa: bool = False
    ) -> dict[str, Any]:
        if prefer_rsa:
            reply = await self._rsa_login(username, password)
        else:
            reply = await self.request(
                MSG_LOGIN,
                {
                    "EncryptType": "MD5",
                    "LoginType": "DVRIP-Web",
                    "PassWord": sofia_hash(password),
                    "UserName": username,
                },
            )
            if reply.get("Ret") == 124:
                reply = await self._rsa_login(username, password)
        ret = reply.get("Ret")
        if ret in RET_BAD_PASSWORD:
            raise DVRIPAuthError(f"login rejected (Ret {ret})")
        if ret not in RET_OK and ret != 0:
            raise DVRIPError(f"login failed (Ret {ret})")
        self.session = _hex(reply["SessionID"])
        return reply

    async def _rsa_login(self, username: str, password: str) -> dict[str, Any]:
        claim_packet = await self._request_packet(
            MSG_MONITOR_CLAIM,
            {
                "Name": "OPMonitor",
                "OPMonitor": {
                    "Action": "Claim",
                    "Parameter": {
                        "Channel": 0,
                        "CombinMode": "CONNECT_ALL",
                        "StreamType": "Main",
                        "TransMode": "TCP",
                    },
                },
                "SessionID": "0x000001869f",
            },
            session=RSA_CLAIM_SESSION,
            channel=1,
            total_pkt=RSA_CLAIM_TOTAL_PKT,
        )
        claim = _decode_claim(claim_packet)
        if claim.get("Ret") not in (0, 100):
            return claim
        key_value = claim.get("PublicKey")
        if not isinstance(key_value, str) or not key_value:
            raise DVRIPProtocolError("RSA login claim did not include a public key")
        public_key = _parse_rsa_public_key(key_value)
        communicate_key = "".join(secrets.choice(SOFIA_CHARS) for _ in range(16))
        payload = {
            "EncryptType": "MD5",
            "LoginType": "DVRIP-Web",
            "UserName": _rsa_encrypt_hex(public_key, username),
            "PassWord": _rsa_encrypt_hex(public_key, sofia_hash(password)),
            "CommunicateKey": _rsa_encrypt_hex(public_key, communicate_key),
            "UserAgent": "",
        }
        reply = await self.request(MSG_LOGIN, payload, session=0)
        if reply.get("Ret") not in (0, 100):
            return reply
        self.communicate_key = communicate_key
        encryption_types = claim.get("DataEncryptionType")
        claim_supports_aes = isinstance(encryption_types, dict) and any(
            encryption_types.get(name) is True for name in ("AES", "AESV2")
        )
        self.data_use_aes = reply.get("DataUseAES") is True or claim_supports_aes
        self.not_encrypt_msg_ids = (
            _parse_not_encrypt_msg_ids(claim.get("NotEncryptMsgID"))
            | _parse_not_encrypt_msg_ids(reply.get("NotEncryptMsgID"))
        )
        _LOGGER.debug(
            "RSA login to %s negotiated AES=%s (claim supports AES=%s), "
            "unencrypted messages=%s",
            self._writer.get_extra_info("peername"),
            self.data_use_aes,
            claim_supports_aes,
            sorted(self.not_encrypt_msg_ids),
        )
        return reply

    async def _request_packet(
        self,
        msg_id: int,
        payload: dict[str, Any],
        *,
        session: int,
        channel: int,
        total_pkt: int,
    ) -> tuple[int, bytes]:
        await self.send(
            msg_id, payload, session=session, channel=channel, total_pkt=total_pkt
        )
        while True:
            reply = await self.read()
            if reply[0] == msg_id + 1:
                return reply

    def copy_auth_from(self, other: Connection) -> None:
        """Use the authenticated control session's encryption on a data socket."""
        self.communicate_key = other.communicate_key
        self.data_use_aes = other.data_use_aes
        self.not_encrypt_msg_ids = other.not_encrypt_msg_ids

    async def close(self) -> None:
        self._writer.close()
        with contextlib.suppress(Exception):
            await self._writer.wait_closed()

    @property
    def closed(self) -> bool:
        return self._writer.is_closing()


class DVRIPClient:
    """Logged-in control connection, opened on demand and closed when idle."""

    IDLE_CLOSE = 120

    def __init__(
        self,
        host: str,
        port: int,
        username: str,
        password: str,
        *,
        prefer_rsa: bool = False,
    ) -> None:
        self.host = host
        self.port = port
        self._username = username
        self._password = password
        self._prefer_rsa = prefer_rsa
        self._conn: Connection | None = None
        self._lock = asyncio.Lock()
        self._alive_interval = 20
        self._keepalive: asyncio.Task | None = None
        self._last_used = 0.0
        self.login_info: dict[str, Any] = {}

    async def _connect(self) -> Connection:
        conn = await Connection.open(self.host, self.port)
        try:
            self.login_info = await conn.login(
                self._username, self._password, prefer_rsa=self._prefer_rsa
            )
        except BaseException:
            await conn.close()
            raise
        self._alive_interval = int(self.login_info.get("AliveInterval") or 20)
        return conn

    async def open_session(self) -> Connection:
        """A separate logged-in control connection (used per playback)."""
        return await self._connect()

    async def request(self, msg_id: int, payload: dict[str, Any]) -> dict[str, Any]:
        async with self._lock:
            loop = asyncio.get_running_loop()
            for attempt in (1, 2):
                if self._conn is None or self._conn.closed:
                    self._conn = await self._connect()
                    self._keepalive = loop.create_task(self._keepalive_loop())
                try:
                    reply = await self._conn.request(msg_id, payload)
                except DVRIPError:
                    await self._drop()
                    if attempt == 2:
                        raise
                    continue
                self._last_used = loop.time()
                return reply
        raise AssertionError

    async def _keepalive_loop(self) -> None:
        loop = asyncio.get_running_loop()
        while True:
            await asyncio.sleep(self._alive_interval)
            async with self._lock:
                if self._conn is None:
                    return
                if loop.time() - self._last_used > self.IDLE_CLOSE:
                    await self._drop(cancel=False)
                    return
                try:
                    await self._conn.request(MSG_KEEPALIVE, {"Name": "KeepAlive"})
                except DVRIPError:
                    await self._drop(cancel=False)
                    return

    async def _drop(self, cancel: bool = True) -> None:
        if cancel and self._keepalive:
            self._keepalive.cancel()
        self._keepalive = None
        if self._conn:
            await self._conn.close()
        self._conn = None

    async def close(self) -> None:
        async with self._lock:
            await self._drop()

    # --- API ---------------------------------------------------------------

    async def system_info(self) -> dict[str, Any]:
        reply = await self.request(MSG_INFO, {"Name": "SystemInfo"})
        return reply.get("SystemInfo") or {}

    async def log(self, begin: datetime, end: datetime, kind: str = "LogAll") -> list[dict]:
        """System log entries (newest first, max 128 per call)."""
        out: list[dict] = []
        position = 0
        while True:
            reply = await self.request(
                MSG_LOG_QUERY,
                {
                    "Name": "OPLogQuery",
                    "OPLogQuery": {
                        "BeginTime": begin.strftime(TIME_FORMAT),
                        "EndTime": end.strftime(TIME_FORMAT),
                        "LogPosition": position,
                        "Type": kind,
                    },
                },
            )
            page = reply.get("OPLogQuery") or []
            if reply.get("Ret") not in RET_OK or not page:
                return out
            out += page
            position = max(int(e.get("Position", 0)) for e in page) + 1
            if len(page) < 128 or len(out) > 20000:
                return out

    async def info(self, name: str) -> Any:
        """1020 info: SystemInfo, StorageInfo, WorkState, …"""
        reply = await self.request(MSG_INFO, {"Name": name})
        if reply.get("Ret") not in RET_OK:
            raise DVRIPError(f"{name}: Ret {reply.get('Ret')}")
        return reply.get(name)

    async def config_get(self, name: str) -> Any:
        reply = await self.request(MSG_CONFIG_GET, {"Name": name})
        if reply.get("Ret") not in RET_OK:
            raise DVRIPError(f"{name}: Ret {reply.get('Ret')}")
        return reply.get(name)

    async def config_set(self, name: str, value: Any) -> None:
        """Write one config; use "Name.[i]" for a single channel's element."""
        reply = await self.request(MSG_CONFIG_SET, {"Name": name, name: value})
        if reply.get("Ret") not in RET_OK:
            raise DVRIPError(f"setting {name} failed (Ret {reply.get('Ret')})")

    async def query(self, msg_id: int, name: str, body: Any = None) -> dict[str, Any]:
        """Any request by message id and name; the whole reply."""
        payload: dict[str, Any] = {"Name": name}
        if body is not None:
            payload[name] = body
        return await self.request(msg_id, payload)

    async def channel_titles(self) -> list[str]:
        reply = await self.request(MSG_CHANNEL_TITLE, {"Name": "ChannelTitle"})
        return [str(t).strip() for t in reply.get("ChannelTitle") or []]

    async def channel_status(self) -> list[dict[str, Any]]:
        reply = await self.request(MSG_CONFIG_GET, {"Name": "NetWork.ChnStatus"})
        return reply.get("NetWork.ChnStatus") or []

    async def calendar(self, year: int, month: int) -> list[int]:
        """Days of the month (1-based) that have recordings on any channel."""
        reply = await self.request(
            MSG_CALENDAR,
            {
                "Name": "OPSCalendar",
                "OPSCalendar": {
                    "Year": year,
                    "Month": month,
                    "Event": "*",
                    "FileType": "h264",
                    "Rev": "",
                },
            },
        )
        if reply.get("Ret") not in RET_OK:
            return []
        mask = _hex((reply.get("OPSCalendar") or {}).get("Mask", 0))
        return [day for day in range(1, 32) if mask & (1 << (day - 1))]

    async def recordings(
        self, channel: int, begin: datetime, end: datetime
    ) -> list[Recording]:
        """All files of a channel (0-based) overlapping [begin, end]."""
        found: dict[str, Recording] = {}
        start = begin
        while True:
            reply = await self.request(
                MSG_FILE_QUERY,
                {
                    "Name": "OPFileQuery",
                    "OPFileQuery": {
                        "BeginTime": start.strftime(TIME_FORMAT),
                        "EndTime": end.strftime(TIME_FORMAT),
                        "Channel": channel,
                        "DriverTypeMask": "0x0000FFFF",
                        "Event": "*",
                        "Type": "h264",
                        "StreamType": "0x00000000",
                    },
                },
            )
            ret = reply.get("Ret")
            if ret in RET_NO_FILES:
                break
            if ret not in RET_OK + (110, 111):
                raise DVRIPError(f"file query failed (Ret {ret})")
            page = [Recording.from_json(channel, i) for i in reply.get("OPFileQuery") or []]
            new = [r for r in page if r.file_name not in found]
            for rec in new:
                found[rec.file_name] = rec
            if len(page) < FILE_PAGE or not new:
                break
            start = max(r.end for r in page)
            if start >= end:
                break
        return sorted(found.values(), key=lambda r: r.begin)

    @contextlib.asynccontextmanager
    async def download(
        self,
        rec: Recording,
        start: datetime | None = None,
        action: str = "DownloadStart",
        then: dict[str, Any] | None = None,
    ) -> AsyncIterator[AsyncIterator[bytes]]:
        """Stream a recording's raw bytes (Xiongmai frame format).

        Uses its own login: second TCP connection claims the playback with
        the session id, the control connection starts it (DVRIP-Web clients
        do the same). An empty data packet ends the file.
        """
        control = await self.open_session()
        data: Connection | None = None
        params = {
            "PlayMode": "ByName",
            "FileName": rec.file_name,
            "StreamType": 0,
            "Value": 0,
            "TransMode": "TCP",
        }
        body = {
            "StartTime": (start or rec.begin).strftime(TIME_FORMAT),
            "EndTime": rec.end.strftime(TIME_FORMAT),
            "Parameter": params,
        }
        keepalive: asyncio.Task | None = None

        async def control_request(extra: dict[str, Any]) -> dict[str, Any]:
            op = {**body, **extra, "Parameter": {**params, **extra.get("Parameter", {})}}
            return await control.request(MSG_PLAYBACK, {"Name": "OPPlayBack", "OPPlayBack": op})

        try:
            data = await Connection.open(self.host, self.port)
            data.session = control.session
            data.copy_auth_from(control)
            reply = await data.request(
                MSG_PLAYBACK_CLAIM,
                {"Name": "OPPlayBack", "OPPlayBack": {"Action": "Claim", **body}},
            )
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"playback claim failed (Ret {reply.get('Ret')})")
            reply = await control.request(
                MSG_PLAYBACK,
                {"Name": "OPPlayBack", "OPPlayBack": {"Action": action, **body}},
            )
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"download start failed (Ret {reply.get('Ret')})")
            if then:
                # e.g. {"Action": "Fast", "Parameter": {"Value": n}} on a paced "Start"
                reply = await control_request(then)
                _LOGGER.debug("Playback control %s -> %s", then, reply)

            async def _keepalive() -> None:
                while True:
                    await asyncio.sleep(self._alive_interval)
                    await control.send(MSG_KEEPALIVE, {"Name": "KeepAlive"})
                    # Replies are not read; the NVR does not need us to.

            keepalive = asyncio.get_running_loop().create_task(_keepalive())

            async def _chunks() -> AsyncIterator[bytes]:
                assert data is not None
                while True:
                    msg_id, chunk = await data.read(timeout=30)
                    if msg_id not in (MSG_DOWNLOAD_DATA, MSG_PLAYBACK_DATA):
                        _LOGGER.debug("Ignoring message %s on data connection", msg_id)
                        continue
                    if not chunk:
                        return
                    yield chunk

            yield _chunks()
        finally:
            if keepalive:
                keepalive.cancel()
            with contextlib.suppress(Exception):
                await control.send(
                    MSG_PLAYBACK,
                    {
                    "Name": "OPPlayBack",
                    "OPPlayBack": {
                        "Action": "DownloadStop" if action == "DownloadStart" else "Stop",
                        **body,
                    },
                },
                )
            if data:
                await data.close()
            await control.close()

    async def request_keyframe(self, channel: int, sub: bool) -> None:
        """Make the camera send a key frame, to everyone watching the stream.

        Starting a live session does that (RTSP only does it for the first
        viewer), so start one and stop it at the first key frame.
        """
        params = {
            "Channel": channel,
            "CombinMode": "NONE",
            "StreamType": "Extra1" if sub else "Main",
            "TransMode": "TCP",
        }

        def body(action: str) -> dict[str, Any]:
            return {"Name": "OPMonitor", "OPMonitor": {"Action": action, "Parameter": params}}

        control = await self.open_session()
        data: Connection | None = None
        started = False
        try:
            data = await Connection.open(self.host, self.port)
            data.session = control.session
            data.copy_auth_from(control)
            reply = await data.request(MSG_MONITOR_CLAIM, body("Claim"))
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"live claim failed (Ret {reply.get('Ret')})")
            started = True
            reply = await control.request(MSG_MONITOR, body("Start"))
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"live start failed (Ret {reply.get('Ret')})")
            parser = FrameParser()
            async with asyncio.timeout(KEYFRAME_WAIT):
                while True:
                    _, chunk = await data.read()
                    if any(f.kind in FRAME_I for f in parser.feed(chunk)):
                        return
        except TimeoutError as err:
            raise DVRIPError("no key frame") from err
        finally:
            if started:
                with contextlib.suppress(Exception):
                    await control.send(MSG_MONITOR, body("Stop"))
            if data:
                await data.close()
            await control.close()

    async def snapshot_frame(self, channel: int, sub: bool = True) -> Frame:
        """Return the first key frame of a live DVRIP session.

        Newer NVRs often fail or time out on RTSP still-image snapshots, while
        the DVRIP live stream still delivers a key frame immediately. The
        connection is closed right after the frame is received.
        """
        params = {
            "Channel": channel,
            "CombinMode": "NONE",
            "StreamType": "Extra1" if sub else "Main",
            "TransMode": "TCP",
        }

        def body(action: str) -> dict[str, Any]:
            return {"Name": "OPMonitor", "OPMonitor": {"Action": action, "Parameter": params}}

        control = await self.open_session()
        data: Connection | None = None
        started = False
        try:
            data = await Connection.open(self.host, self.port)
            data.session = control.session
            data.copy_auth_from(control)
            reply = await data.request(MSG_MONITOR_CLAIM, body("Claim"))
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"live claim failed (Ret {reply.get('Ret')})")
            started = True
            reply = await control.request(MSG_MONITOR, body("Start"))
            if reply.get("Ret") not in RET_OK:
                raise DVRIPError(f"live start failed (Ret {reply.get('Ret')})")
            parser = FrameParser()
            async with asyncio.timeout(KEYFRAME_WAIT):
                while True:
                    _, chunk = await data.read()
                    for frame in parser.feed(chunk):
                        if frame.kind in FRAME_I:
                            return frame
        except TimeoutError as err:
            raise DVRIPError("no key frame") from err
        finally:
            if started:
                with contextlib.suppress(Exception):
                    await control.send(MSG_MONITOR, body("Stop"))
            if data:
                await data.close()
            await control.close()


# --- Media frames -----------------------------------------------------------

FRAME_I = (0xFC, 0xFE)
FRAME_P = 0xFD
FRAME_AUDIO = 0xFA
FRAME_INFO = 0xF9
_FRAME_TYPES = bytes(range(0xF9, 0xFF))

CODEC_H264 = 2
CODEC_H265 = 3
AUDIO_ALAW = 0x0E
AUDIO_ULAW = 0x0A


@dataclass(frozen=True, slots=True)
class Frame:
    kind: int
    data: bytes  # payload without the Xiongmai header
    codec: int = 0  # video codec (I-frames) or audio codec
    fps: int = 0  # I-frames only
    stamp: int = 0  # I-frames only: packed local date/time, 1 s resolution


class FrameParser:
    """Splits the joined media bytes into frames, resyncing on garbage."""

    def __init__(self) -> None:
        self._buf = bytearray()
        self.skipped = 0

    def feed(self, chunk: bytes) -> list[Frame]:
        buf = self._buf
        buf += chunk
        frames: list[Frame] = []
        pos = 0
        while True:
            if len(buf) - pos < 16:
                break
            if buf[pos : pos + 3] != b"\0\0\1" or buf[pos + 3] not in _FRAME_TYPES:
                nxt = self._resync(buf, pos + 1)
                self.skipped += nxt - pos
                pos = nxt
                continue
            kind = buf[pos + 3]
            if kind in FRAME_I:
                hdr, size = 16, int.from_bytes(buf[pos + 12 : pos + 16], "little")
            elif kind == FRAME_P:
                hdr, size = 8, int.from_bytes(buf[pos + 4 : pos + 8], "little")
            else:
                hdr, size = 8, int.from_bytes(buf[pos + 6 : pos + 8], "little")
            if size > 8 * 1024 * 1024:
                self.skipped += 1
                pos += 1
                continue
            if len(buf) - pos < hdr + size:
                break
            payload = bytes(buf[pos + hdr : pos + hdr + size])
            if kind in FRAME_I:
                frame = Frame(
                    kind,
                    payload,
                    buf[pos + 4] & 0x0F,
                    buf[pos + 5],
                    int.from_bytes(buf[pos + 8 : pos + 12], "little"),
                )
            elif kind in (FRAME_AUDIO, FRAME_INFO):
                frame = Frame(kind, payload, buf[pos + 4])
            else:
                frame = Frame(kind, payload)
            frames.append(frame)
            pos += hdr + size
        del buf[:pos]
        return frames

    @staticmethod
    def _resync(buf: bytearray, start: int) -> int:
        while True:
            idx = buf.find(b"\0\0\1", start)
            if idx < 0:
                return max(start, len(buf) - 3)
            if idx + 3 < len(buf) and buf[idx + 3] in _FRAME_TYPES:
                return idx
            if idx + 3 >= len(buf):
                return idx
            start = idx + 1


def stamp_seconds(stamp: int) -> int:
    """Seconds since 2000-01-01 of a packed I-frame time (good for differences)."""
    second = stamp & 0x3F
    minute = (stamp >> 6) & 0x3F
    hour = (stamp >> 12) & 0x1F
    day = (stamp >> 17) & 0x1F
    month = (stamp >> 22) & 0x0F
    year = 2000 + (stamp >> 26)
    try:
        moment = datetime(year, month, day, hour, minute, second)
    except ValueError:
        return 0
    return int((moment - datetime(2000, 1, 1)).total_seconds())
