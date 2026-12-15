"""Small helpers shared by the integration and the standalone app."""

from __future__ import annotations

import asyncio
import hashlib
import io
import os
import re
import tarfile
import zipfile
from collections.abc import Coroutine
from pathlib import Path
from typing import Any, Protocol
from urllib.parse import quote, urlsplit

import aiohttp

_TASKS: set[asyncio.Task] = set()


# go2rtc logs source URLs; the NVR's RTSP URL carries the password
SECRETS = re.compile(r"(password=)[^&\s\"]*|(://[^:/@\s]+:)[^/@\s]*(@)", re.I)


def redact(text: str) -> str:
    return SECRETS.sub(lambda m: f"{m[1]}***" if m[1] else f"{m[2]}***{m[3]}", text)


def source_variable(name: str) -> str:
    """The environment variable go2rtc reads a stream's source from: in its config
    the NVR's password would be on disk."""
    return "XMEYE_" + re.sub(r"\W", "_", name).upper()


def background(coro: Coroutine[Any, Any, Any], name: str) -> asyncio.Task:
    """A task that is kept referenced until it ends."""
    task = asyncio.get_running_loop().create_task(coro, name=name)
    _TASKS.add(task)
    task.add_done_callback(_TASKS.discard)
    return task


# The NVR compares the login in the URL as it is written: p%40ss is not p@ss to it.
# Only what would break the URL is encoded (a password with those cannot log in).
RTSP_SAFE = "!$()*+,/:;=@[]"


def rtsp_url(host: str, port: int, username: str, password: str, channel: int, sub: bool) -> str:
    """Live video of a 0-based channel."""
    user, password = quote(username, safe=RTSP_SAFE), quote(password, safe=RTSP_SAFE)
    return (
        f"rtsp://{host}:{port}/user={user}&password={password}"
        f"&channel={channel + 1}&stream={1 if sub else 0}.sdp?"
    )


async def rtsp_check(url: str, timeout: float = 5) -> str:
    """"ok", "unreachable" (no RTSP server there) or "auth" (it refuses the login)."""
    parts = urlsplit(url)
    writer = None
    answered = False
    try:
        async with asyncio.timeout(timeout):
            reader, writer = await asyncio.open_connection(parts.hostname, parts.port)
            # OPTIONS needs no login; a camera that is offline may never answer DESCRIBE
            for seq, (method, target) in enumerate(
                (("OPTIONS", f"rtsp://{parts.netloc}/"), ("DESCRIBE", url)), 1
            ):
                writer.write(f"{method} {target} RTSP/1.0\r\nCSeq: {seq}\r\n\r\n".encode())
                await writer.drain()
                head = await reader.readuntil(b"\r\n\r\n")
                if not head.startswith(b"RTSP/"):
                    break
                answered = True
                if method == "DESCRIBE" and head.split(None, 2)[1] == b"401":
                    return "auth"
    except (OSError, TimeoutError, EOFError, asyncio.LimitOverrunError):
        pass
    finally:
        if writer:
            writer.close()
    return "ok" if answered else "unreachable"


class Store(Protocol):
    """What is used of Home Assistant's Store (the standalone app has its own)."""

    async def async_load(self) -> Any: ...

    async def async_save(self, data: Any) -> None: ...

    def async_delay_save(self, data_func: Any, delay: float = 0) -> None: ...


async def download_binary(
    session: aiohttp.ClientSession,
    url: str,
    sha256: str,
    target: Path,
    member: str | None = None,
) -> None:
    """Fetch an executable, check its hash and save it as `target`.

    For a zip (a release archive or a wheel) or a .tgz, `member` is the prefix
    of the path inside it to extract.
    """
    async with session.get(url, timeout=aiohttp.ClientTimeout(total=600)) as resp:
        resp.raise_for_status()
        data = await resp.read()
    if hashlib.sha256(data).hexdigest() != sha256:
        raise ValueError(f"{url} has the wrong checksum")

    def _save() -> None:
        body = data
        if member is not None and data[:2] == b"\x1f\x8b":
            with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
                info = next(m for m in tar.getmembers() if m.isfile() and m.name.startswith(member))
                body = tar.extractfile(info).read()  # type: ignore[union-attr]
        elif member is not None:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                name = next(n for n in archive.namelist() if n.startswith(member))
                body = archive.read(name)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_name(target.name + ".tmp")
        tmp.write_bytes(body)
        os.chmod(tmp, 0o755)
        tmp.replace(target)

    await asyncio.to_thread(_save)
