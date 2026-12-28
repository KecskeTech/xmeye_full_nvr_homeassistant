# Architecture Guidelines

## Overview

One Xiongmai / XMeye NVR integration for Home Assistant + standalone app. Same panel run in both. Fork add RSA/AES DVRIP login for newer NVR firmware.

## Module Boundaries

- `custom_components/xmeye_full_nvr/` is Home Assistant integration.
- Shared Home Assistant-free modules: `alarm`, `commands`, `const`, `dvrip`, `go2rtc`, `homekit`, `nvr`, `nvrconfig`, `playback`, `thumbnails`, `tsmux`, `util`.
- Shared modules never import `homeassistant` at runtime. `standalone/build.py` checks this.
- Home Assistant-only modules: `__init__`, `api`, `binary_sensor`, `camera`, `config_flow`, `panel`.
- `standalone/xmeye_app/` load shared modules as `xmeye_core`. It serve same `frontend/xmeye-full-nvr-panel.js`.
- Frontend have no build step. Edit plain JS/CSS files directly.

## Integration Behavior

- Config entry data hold NVR host, DVRIP port, RTSP port, username, password.
- Passwords never leave server. Use `hide_secrets` / `keep_secrets` for NVR config responses.
- Snapshots: NVR `/webcapture.jpg?command=snap&channel=<1-based>&user=...&password=...` first. DVRIP live keyframe second. RTSP last.
- Person binary sensors start disabled. Motion sensors start enabled.
- Alarm listener run in event loop. Never parse full event history per panel request.
- Fork keep upstream features. Add fork-specific behavior cleanly. Keep links + branding on `KecskeTech/xmeye_full_nvr_homeassistant`.

## Dependencies

- Keep `custom_components/xmeye_full_nvr/manifest.json` version in sync with releases.
- Runtime Python dependency: `cryptography>=42` for RSA/AES auth.
- Deep design notes: [docs/DEVELOPMENT.md](../DEVELOPMENT.md).
