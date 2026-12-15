"""Config flow for XMeye Full NVR."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    SOURCE_RECONFIGURE,
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.const import CONF_HOST, CONF_PASSWORD, CONF_PORT, CONF_USERNAME
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .const import (
    CONF_HIDDEN,
    CONF_RTSP_PORT,
    CONF_TRANSCODE_H265,
    DEFAULT_PORT,
    DEFAULT_RTSP_PORT,
    DEFAULT_TRANSCODE_H265,
    DOMAIN,
)
from .dvrip import DVRIPAuthError, DVRIPClient, DVRIPError
from .nvr import hidden_channels
from .nvrconfig import rtsp_port
from .util import rtsp_check, rtsp_url

PASSWORD = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))
PORT = vol.All(int, vol.Range(min=1, max=65535))

CONNECTION = vol.Schema(
    {
        vol.Required(CONF_HOST): str,
        vol.Required(CONF_PORT, default=DEFAULT_PORT): int,
        vol.Required(CONF_RTSP_PORT, default=DEFAULT_RTSP_PORT): PORT,
        vol.Required(CONF_USERNAME, default="admin"): str,
        vol.Optional(CONF_PASSWORD, default=""): PASSWORD,
    }
)


async def _validate(data: Mapping[str, Any]) -> tuple[dict[str, Any] | None, dict[str, str]]:
    client = DVRIPClient(
        data[CONF_HOST], data[CONF_PORT], data[CONF_USERNAME], data[CONF_PASSWORD]
    )
    try:
        return await client.system_info(), {}
    except DVRIPAuthError:
        return None, {"base": "invalid_auth"}
    except DVRIPError:
        return None, {"base": "cannot_connect"}
    finally:
        await client.close()


async def _nvr_rtsp_port(data: Mapping[str, Any]) -> int | None:
    """The RTSP port set on the NVR itself."""
    client = DVRIPClient(
        data[CONF_HOST], data[CONF_PORT], data[CONF_USERNAME], data[CONF_PASSWORD]
    )
    try:
        return rtsp_port(await client.config_get("NetWork.RTSP"))
    except DVRIPError:
        return None
    finally:
        await client.close()


class XMeyeConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    def __init__(self) -> None:
        self._data: dict[str, Any] = {}
        self._title = ""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            info, errors = await _validate(user_input)
            if info is not None:
                await self.async_set_unique_id(str(info.get("SerialNo") or user_input[CONF_HOST]))
                # the entry's update listener reloads it
                self._abort_if_unique_id_configured(
                    updates={CONF_HOST: user_input[CONF_HOST], CONF_PORT: user_input[CONF_PORT]},
                    reload_on_update=False,
                )
                self._data = user_input
                self._title = f"{info.get('HardWare') or 'NVR'} ({user_input[CONF_HOST]})"
                return await self._check_rtsp()
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(CONNECTION, user_input),
            errors=errors,
        )

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            # an empty password keeps the current one
            data = {**entry.data, **user_input}
            data[CONF_PASSWORD] = user_input.get(CONF_PASSWORD) or entry.data[CONF_PASSWORD]
            info, errors = await _validate(data)
            if info is not None:
                if serial := info.get("SerialNo"):
                    await self.async_set_unique_id(str(serial))
                    self._abort_if_unique_id_mismatch()
                self._data = data
                return await self._check_rtsp()
        suggested = user_input or {k: v for k, v in entry.data.items() if k != CONF_PASSWORD}
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(CONNECTION, suggested),
            errors=errors,
        )

    async def _check_rtsp(self) -> ConfigFlowResult:
        """Live video needs the NVR's RTSP server: say so now when it does not answer."""
        state = await self._rtsp_state()
        if state == "ok":
            return self._finish()
        if state == "auth":
            return await self.async_step_rtsp_login()
        return await self.async_step_rtsp()

    async def _rtsp_state(self) -> str:
        data = self._data
        return await rtsp_check(
            rtsp_url(
                data[CONF_HOST], data[CONF_RTSP_PORT], data[CONF_USERNAME], data[CONF_PASSWORD], 0, True
            )
        )

    async def async_step_rtsp_login(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """The RTSP server refuses the login that the NVR itself took."""
        if user_input is not None:
            return self._finish()
        return self.async_show_form(step_id="rtsp_login", data_schema=vol.Schema({}))

    async def async_step_rtsp(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """No RTSP there: another port, or go on without live video (the same port again)."""
        tried = self._data[CONF_RTSP_PORT]
        if user_input is not None:
            port = user_input[CONF_RTSP_PORT]
            self._data = {**self._data, CONF_RTSP_PORT: port}
            if port == tried:
                return self._finish()
            if await self._rtsp_state() != "unreachable":
                return await self._check_rtsp()
            tried = suggested = port
        else:
            suggested = await _nvr_rtsp_port(self._data) or tried
        return self.async_show_form(
            step_id="rtsp",
            data_schema=vol.Schema({vol.Required(CONF_RTSP_PORT, default=suggested): PORT}),
            description_placeholders={"host": self._data[CONF_HOST], "port": str(tried)},
        )

    def _finish(self) -> ConfigFlowResult:
        if self.source == SOURCE_RECONFIGURE:
            return self._update(self._get_reconfigure_entry(), "reconfigure_successful")
        return self.async_create_entry(title=self._title, data=self._data)

    def _update(self, entry: ConfigEntry, reason: str) -> ConfigFlowResult:
        """Save self._data. A loaded entry reloads through its update listener."""
        loaded = bool(entry.update_listeners)
        self.hass.config_entries.async_update_entry(entry, data=self._data)
        if not loaded:
            self.hass.config_entries.async_schedule_reload(entry.entry_id)
        return self.async_abort(reason=reason)

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        entry = self._get_reauth_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            data = {**entry.data, CONF_PASSWORD: user_input[CONF_PASSWORD]}
            info, errors = await _validate(data)
            if info is not None:
                self._data = data
                return self._update(entry, "reauth_successful")
        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=vol.Schema({vol.Optional(CONF_PASSWORD, default=""): PASSWORD}),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return XMeyeOptionsFlow()


class XMeyeOptionsFlow(OptionsFlow):
    """Which cameras to show (names come from the NVR) and H.265 handling."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        entry = self.config_entry
        nvr_channels: dict[int, str] = (
            entry.runtime_data.nvr_channels if hasattr(entry, "runtime_data") else {}
        )
        if user_input is not None:
            shown = set(user_input.get("cameras", []))
            return self.async_create_entry(
                data={
                    CONF_TRANSCODE_H265: user_input[CONF_TRANSCODE_H265],
                    CONF_HIDDEN: sorted(
                        (str(ch + 1) for ch in nvr_channels if str(ch + 1) not in shown), key=int
                    ),
                }
            )
        hidden = hidden_channels(entry.options)
        cameras = [
            SelectOptionDict(value=str(ch + 1), label=f"{ch + 1}. {title}")
            for ch, title in nvr_channels.items()
        ]
        schema = vol.Schema(
            {
                vol.Optional(
                    "cameras", default=[c["value"] for c in cameras if c["value"] not in hidden]
                ): SelectSelector(
                    SelectSelectorConfig(
                        options=cameras, multiple=True, mode=SelectSelectorMode.LIST
                    )
                ),
                vol.Required(
                    CONF_TRANSCODE_H265,
                    default=entry.options.get(CONF_TRANSCODE_H265, DEFAULT_TRANSCODE_H265),
                ): BooleanSelector(),
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema)
