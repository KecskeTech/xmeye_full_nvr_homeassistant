# Testing Guidelines

## Overview
There is no full automated test suite in this repo. Validate syntax, shared-module boundaries, and behavior with the mock NVR or a real NVR.

## Checks Before Commit
1. Python syntax:
   ```bash
   python3 -m py_compile custom_components/xmeye_full_nvr/*.py
   ```
2. Frontend syntax:
   ```bash
   node --check custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js
   ```
3. Check shared modules stay HA-free (the same rule as `standalone/build.py`):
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
4. If standalone files changed, verify `python standalone/build.py` in a suitable build environment.

## Mock NVR
```bash
python tools/mock_nvr.py some-recording.xm --port 34599
```
- Login: `admin` / `test`.
- Lists recordings every 10 minutes on channels 1 and 9.
- No RTSP server, so live tiles stay empty.

## Real NVR Testing
- NVR LAN test device: `192.168.5.5`, DVRIP `34567`, RTSP `554`; channel snapshots use `/webcapture.jpg`.
- Use credentials entered by the user; never commit or print secrets.
- Avoid repeated wrong-password attempts: the NVR can lock out the IP.
- For UI changes, verify the panel in Home Assistant after updating the integration and restarting HA. Hard-refresh (`Ctrl+F5`) to bypass cached panel JS.
- For speed controls, test 1×, 2×, 4×, 8×, 16× and confirm only supported values are accepted by `xmeye_full_nvr/play`.
