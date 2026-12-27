# Architecture Guidelines

## Overview
One Xiongmai / XMeye NVR integration for Home Assistant plus a standalone app. The panel is shared by both. The fork adds RSA/AES DVRIP login support for newer NVR firmware.

## Module Boundaries
- `custom_components/xmeye_full_nvr/` is the Home Assistant integration.
- Shared, Home Assistant-free modules: `alarm`, `commands`, `const`, `dvrip`, `go2rtc`, `homekit`, `nvr`, `nvrconfig`, `playback`, `thumbnails`, `tsmux`, `util`.
- These shared modules must not import `homeassistant` at runtime. `standalone/build.py` checks this.
- Home Assistant-only modules: `__init__`, `api`, `binary_sensor`, `camera`, `config_flow`, `panel`.
- `standalone/xmeye_app/` loads shared modules as `xmeye_core` and serves the same `frontend/xmeye-full-nvr-panel.js`.
- No frontend build step: edit the plain JS/CSS files directly.

## Integration Behavior
- Config entry data holds NVR host, DVRIP port, RTSP port, username, and password.
- Passwords never leave the server: use `hide_secrets` / `keep_secrets` for NVR config responses.
- Camera snapshots use the NVR `/webcapture.jpg?command=snap&channel=<1-based>&user=...&password=...` endpoint first, then DVRIP live keyframe, then RTSP fallback.
- Person binary sensors are created disabled by default; motion sensors are enabled.
- The alarm listener runs in the event loop. Never parse full event history per panel request.
- The fork keeps the original project's features and only adds fork-specific behavior cleanly; keep links and branding pointing to `KecskeTech/xmeye_full_nvr_homeassistant`.

## Dependencies
- Keep `custom_components/xmeye_full_nvr/manifest.json` version in sync with releases.
- Runtime Python dependency: `cryptography>=42` (needed for RSA/AES auth).
- Detailed internal design lives in [docs/DEVELOPMENT.md](../DEVELOPMENT.md).
