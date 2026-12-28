# Testing Guidelines

## Overview

No full automated test suite here. Check syntax, shared-module boundary, and behavior with mock NVR or real NVR.

## Checks Before Commit

1. Python syntax:
   ```bash
   python3 -m py_compile custom_components/xmeye_full_nvr/*.py
   ```
2. Frontend syntax:
   ```bash
   node --check custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js
   ```
3. Shared modules stay HA-free (same rule as `standalone/build.py`):
   ```bash
   python3 - <<'PY'
   import re
   from pathlib import Path
   root = Path("custom_components/xmeye_full_nvr")
   core = ["alarm","commands","const","dvrip","go2rtc","homekit","nvr","nvrconfig","playback","thumbnails","tsmux","util"]
   for name in core:
       text = (root / f"{name}.py").read_text()
       if re.search(r"^(from|import) homeassistant", text, re.M):
           raise SystemExit(f"{name}.py imports homeassistant")
   print("shared modules OK")
   PY
   ```
4. If standalone files changed, run `python standalone/build.py` in suitable build environment.

## Mock NVR

```bash
python tools/mock_nvr.py some-recording.xm --port 34599
```

- Login: `admin` / `test`.
- Lists recordings every 10 minutes on channels 1 and 9.
- No RTSP server. Live tiles stay empty.

## Real NVR Testing

- NVR LAN test device: `192.168.5.5`, DVRIP `34567`, RTSP `554`. Channel snapshots use `/webcapture.jpg`.
- Use credentials entered by user. Never commit or print secrets.
- Avoid repeated wrong-password attempts. NVR can lock out IP.
- UI changes: verify panel in Home Assistant after updating integration and restarting HA. Hard-refresh (`Ctrl+F5`) to bypass cached panel JS.
- Speed test: check `1x`, `2x`, `4x`, `8x`, `16x`. Confirm only supported values accepted by `xmeye_full_nvr/play`.
- Hybrid test: `4x -> 8x -> 16x -> 4x` must not restart HLS or show loading spinner. `2x -> 4x` and `4x -> 2x` still restart once. `1x <-> 2x` must not restart.
