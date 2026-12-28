# Architecture Guidelines

## Overview

One Xiongmai / XMeye NVR integration for Home Assistant plus a standalone app. Same panel runs in both. Fork adds RSA/AES DVRIP login for newer NVR firmware.

## Module Boundaries

- `custom_components/xmeye_full_nvr/` is the Home Assistant integration.
- Shared Home Assistant-free modules: `alarm`, `commands`, `const`, `dvrip`, `go2rtc`, `homekit`, `nvr`, `nvrconfig`, `playback`, `thumbnails`, `tsmux`, `util`.
- Shared modules never import `homeassistant` at runtime. `standalone/build.py` checks this.
- Home Assistant-only modules: `__init__`, `api`, `binary_sensor`, `camera`, `config_flow`, `panel`.
- `standalone/xmeye_app/` loads shared modules as `xmeye_core` and serves the same `frontend/xmeye-full-nvr-panel.js`.
- Frontend has no build step. Edit plain JS/CSS files directly.

## Integration Behavior

- Config entry data holds NVR host, DVRIP port, RTSP port, username, password.
- Passwords never leave server. Use `hide_secrets` / `keep_secrets` for NVR config responses.
- Snapshots: NVR `/webcapture.jpg?command=snap&channel=<1-based>&user=...&password=...` first, DVRIP live keyframe second, RTSP last.
- Person binary sensors start disabled. Motion sensors start enabled.
- Alarm listener runs in event loop. Never parse full event history per panel request.
- Fork keeps upstream features. Add fork-specific behavior cleanly. Keep links and branding on `KecskeTech/xmeye_full_nvr_homeassistant`.

## Dependencies

- Keep `custom_components/xmeye_full_nvr/manifest.json` version in sync with releases.
- Runtime Python dependency: `cryptography>=42` for RSA/AES auth.
- Deep design notes: [docs/DEVELOPMENT.md](../DEVELOPMENT.md).
