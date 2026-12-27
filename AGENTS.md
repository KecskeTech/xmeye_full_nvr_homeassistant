# XMeye Full NVR (RSA Fork)

Home Assistant integration and shared web panel for Xiongmai / XMeye NVRs, with RSA/AES DVRIP login fallback for newer firmware.

## Quick Reference

- **Repo:** `https://github.com/KecskeTech/xmeye_full_nvr_homeassistant` (fork of `kasik96/xmeye_full_nvr_homeassistant`)
- **Dependencies:** Python integration uses `cryptography>=42`; frontend has no build step or package manager.
- **Python syntax:** `python3 -m py_compile custom_components/xmeye_full_nvr/*.py`
- **JavaScript syntax:** `node --check custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js`
- **Mock NVR:** `python tools/mock_nvr.py recording.xm --port 34599`
- **Standalone app build:** `python standalone/build.py`
- **Protocol and design notes:** [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)

## Detailed Instructions

- [Architecture](docs/agent/architecture.md)
- [DVRIP Protocol](docs/agent/dvrip-protocol.md)
- [Panel Frontend](docs/agent/panel.md)
- [Testing](docs/agent/testing.md)
- [Release Workflow](docs/agent/release.md)
