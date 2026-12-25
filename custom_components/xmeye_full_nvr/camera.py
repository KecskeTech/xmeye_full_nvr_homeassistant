"""Live cameras: one per NVR channel, plus a hidden sub-stream camera."""

from __future__ import annotations

import asyncio
import contextlib
import logging
from urllib.parse import quote

import aiohttp
from homeassistant.components.camera import Camera, CameraEntityFeature
from homeassistant.components.ffmpeg import async_get_image, get_ffmpeg_manager
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import XMeyeConfigEntry, XMeyeData
from .const import DOMAIN
from .dvrip import CODEC_H265, DVRIPError, Frame

_LOGGER = logging.getLogger(__name__)

SNAPSHOT_MAX_AGE = 10  # s
SNAPSHOT_KEYFRAME = 1.5  # s to wait for a snapshot before asking for a key frame


async def async_setup_entry(
    hass: HomeAssistant,
    entry: XMeyeConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    data = entry.runtime_data
    async_add_entities(
        XMeyeCamera(data, channel, name, sub)
        for channel, name in data.channels.items()
        for sub in (False, True)
    )


def device_info(data: XMeyeData, channel: int) -> DeviceInfo:
    return DeviceInfo(
        identifiers={(DOMAIN, f"{data.serial}_{channel + 1}")},
        name=data.channels[channel],
        manufacturer="Xiongmai",
        model=f"{data.model} channel {channel + 1}",
    )


class XMeyeCamera(Camera):
    _attr_has_entity_name = True
    _attr_supported_features = CameraEntityFeature.STREAM

    def __init__(self, data: XMeyeData, channel: int, name: str, sub: bool) -> None:
        super().__init__()
        self._data = data
        self._channel = channel
        self._sub = sub
        self._attr_unique_id = f"{data.serial}_{channel + 1}{'_sub' if sub else ''}"
        self._attr_name = "Sub-stream" if sub else None
        self._attr_entity_registry_visible_default = not sub
        self._attr_device_info = device_info(data, channel)
        self._attr_extra_state_attributes = {
            "xmeye_entry_id": data.entry_id,
            "xmeye_channel": channel + 1,
            "xmeye_sub_stream": sub,
        }
        self._image: bytes | None = None
        self._image_time = 0.0
        self._image_lock = asyncio.Lock()

    async def stream_source(self) -> str:
        return self._data.rtsp_url(self._channel, self._sub)

    async def async_camera_image(
        self, width: int | None = None, height: int | None = None
    ) -> bytes | None:
        async with self._image_lock:
            now = asyncio.get_running_loop().time()
            if self._image and now - self._image_time < SNAPSHOT_MAX_AGE:
                return self._image
            image = await self._snapshot(width, height)
            if image:
                self._image, self._image_time = image, now
            return image or self._image

    async def _snapshot(self, width: int | None, height: int | None) -> bytes | None:
        """One picture of the sub stream, straight from the NVR."""
        image = await self._snapshot_http()
        if image:
            return image
        try:
            frame = await self._data.client.snapshot_frame(self._channel, sub=True)
            image = await self._frame_to_jpeg(frame, width, height)
            if image:
                return image
        except (DVRIPError, OSError, TimeoutError) as err:
            _LOGGER.debug("DVRIP snapshot ch%d failed: %s", self._channel + 1, err)
        return await self._snapshot_rtsp(width, height)

    async def _snapshot_http(self) -> bytes | None:
        """JPEG from the NVR's web snapshot endpoint (sub stream)."""
        user = quote(self._data.username, safe="")
        password = quote(self._data.password, safe="")
        url = (
            f"http://{self._data.host}/webcapture.jpg"
            f"?command=snap&channel={self._channel + 1}&user={user}&password={password}"
        )
        session = async_get_clientsession(self.hass)
        try:
            async with asyncio.timeout(10):
                async with session.get(url) as response:
                    if response.status != 200:
                        return None
                    content_type = response.headers.get("Content-Type", "")
                    if not content_type.startswith("image/"):
                        return None
                    data = await response.read()
                    if data.startswith(b"\xff\xd8"):
                        return data
        except (aiohttp.ClientError, OSError, TimeoutError) as err:
            _LOGGER.debug("HTTP snapshot ch%d failed: %s", self._channel + 1, err)
        return None

    async def _snapshot_rtsp(
        self, width: int | None, height: int | None
    ) -> bytes | None:
        """Fallback snapshot from the RTSP sub stream."""
        task = self.hass.async_create_task(
            async_get_image(
                self.hass,
                self._data.rtsp_url(self._channel, sub=True),
                extra_cmd="-rtsp_transport tcp",
                width=width,
                height=height,
            )
        )
        try:
            done, _ = await asyncio.wait({task}, timeout=SNAPSHOT_KEYFRAME)
            if not done:
                # somebody watches the stream, so it did not start with a key frame
                with contextlib.suppress(DVRIPError, OSError):
                    await self._data.request_keyframe(self._channel, True)
            return await task
        finally:
            task.cancel()

    async def _frame_to_jpeg(
        self, frame: Frame, width: int | None, height: int | None
    ) -> bytes | None:
        """Decode one DVRIP key frame into a JPEG."""
        try:
            binary = get_ffmpeg_manager(self.hass).binary
        except (KeyError, AttributeError, ValueError):
            binary = "ffmpeg"
        codec = "hevc" if frame.codec == CODEC_H265 else "h264"
        scale: list[str] = []
        if width or height:
            if width and height:
                scale = ["-vf", f"scale={width}:{height}:force_original_aspect_ratio=decrease"]
            elif width:
                scale = ["-vf", f"scale={width}:-2"]
            else:
                scale = ["-vf", f"scale=-2:{height}"]
        proc = await asyncio.create_subprocess_exec(
            binary,
            "-hide_banner",
            "-loglevel",
            "error",
            "-threads",
            "2",
            "-f",
            codec,
            "-i",
            "pipe:0",
            *scale,
            "-frames:v",
            "1",
            "-q:v",
            "5",
            "-f",
            "mjpeg",
            "pipe:1",
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        try:
            out, _ = await asyncio.wait_for(proc.communicate(frame.data), timeout=20)
        except TimeoutError:
            proc.kill()
            return None
        return out or None
