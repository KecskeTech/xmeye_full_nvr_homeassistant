# DVRIP Protocol Guidelines

## Overview

DVRIP run on port `34567`. Integration talk to NVR directly for recordings, alarms, settings, snapshots, some live keyframe requests. Full wire details live in [docs/DEVELOPMENT.md](../DEVELOPMENT.md).

## Login and Crypto

- Legacy login (`EncryptType: "MD5"`, Sofia hash) work on older firmware.
- Newer firmware answer legacy login with `Ret 124`. Fall back to RSA/AES login automatically.
- Wrong password return `Ret 205`. Avoid NVR IP lockouts during tests.
- Session auth: send `"SessionID": "0x%08X"` in every request after login.
- Keep-alive message `1006` must run while connected.
- RSA/AES code live in `dvrip.py`. Never weaken or bypass auth checks.

## Media and Playback

- Live RTSP use 1-based channel and stream `0` main / `1` sub. Encode only URL-breaking chars (`RTSP_SAFE` in `util.py`).
- Playback downloads use DVRIP `OPPlayBack`. `FrameParser` parse frames.
- Server-side fast playback use one `4x` session: keyframes only, compressed timeline, no audio. Browser `playbackRate` give `4x`, `8x`, `16x` on same session. No stream reload inside fast speeds.
- UI playback speeds are `1`, `2`, `4`, `8`, `16`. Keep server `play` command validation and frontend `SPEEDS` in sync.
- Snapshots: NVR `/webcapture.jpg?command=snap&channel=<1-based>&user=...&password=...` first. Fall back to DVRIP live keyframe, then RTSP.
- Never hardcode NVR credentials. Use config entry values.

## Alarms and Events

- Separate logged-in connection subscribe with message `1500`. Message `1504` carry `AlarmInfo`.
- DVRIP messages use 0-based channels. Panel and API usually use 1-based channels.
- Human detection event: `appEventHumanDetectAlarm`. Motion: `VideoMotion`.

## Safety

- Never log or commit passwords, session IDs, tokens.
- Test on mock NVR or user NVR. Avoid repeated wrong-password attempts.
