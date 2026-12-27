# DVRIP Protocol Guidelines

## Overview
DVRIP runs on port `34567`. The integration talks to the NVR directly for recordings, alarms, settings, snapshots, and some live keyframe requests. Full wire details are in [docs/DEVELOPMENT.md](../DEVELOPMENT.md).

## Login and Crypto
- Legacy login (`EncryptType: "MD5"`, Sofia hash) works on older firmware.
- Newer firmware answers legacy login with `Ret 124`; fall back automatically to RSA/AES login.
- Wrong password responses include `Ret 205`; be careful not to trigger NVR lockouts during testing.
- Session auth: include `"SessionID": "0x%08X"` in every request after login.
- Keep-alive message `1006` must run while connected.
- RSA/AES implementation lives in `dvrip.py`; do not weaken or bypass auth checks.

## Media and Playback
- Live RTSP uses 1-based channel and stream `0` main / `1` sub; encode only URL-breaking characters (`RTSP_SAFE` in `util.py`).
- Playback downloads use DVRIP `OPPlayBack`; frames are parsed by `FrameParser`.
- Server-side fast playback starts at `FAST_SPEED = 4` (keyframes only, compressed timeline).
- UI playback speeds are `1`, `2`, `4`, `8`, `16`. Keep the server `play` command validation and `SPEEDS` in sync.
- Snapshots: prefer NVR `/webcapture.jpg?command=snap&channel=<1-based>&user=...&password=...`; fall back to DVRIP live keyframe, then RTSP.
- Never hardcode NVR credentials. Use the config entry values.

## Alarms and Events
- Separate logged-in connection subscribes with message `1500`; message `1504` carries `AlarmInfo`.
- Channel numbers are 0-based in DVRIP messages; the panel/API usually uses 1-based channels.
- Human detection event name: `appEventHumanDetectAlarm`; motion: `VideoMotion`.

## Safety
- Do not log or commit passwords, session IDs, or tokens.
- Test against the mock NVR or the user's NVR; avoid repeated wrong-password attempts.
