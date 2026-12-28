# XMeye Full NVR (RSA Fork)

Home Assistant integration and shared web panel for Xiongmai / XMeye NVRs. Fork adds RSA/AES DVRIP login fallback for newer firmware.

## Quick Reference

- **Repo:** `https://github.com/KecskeTech/xmeye_full_nvr_homeassistant` (fork of `kasik96/xmeye_full_nvr_homeassistant`)
- **Dependencies:** Python integration needs `cryptography>=42`. Frontend has no build step and no package manager.
- **Python syntax:** `python3 -m py_compile custom_components/xmeye_full_nvr/*.py`
- **JavaScript syntax:** `node --check custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js`
- **Mock NVR:** `python tools/mock_nvr.py recording.xm --port 34599`
- **Standalone app build:** `python standalone/build.py`
- **Protocol and design notes:** [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)

## Hard Rules

- Read only the linked doc needed. Details live in `docs/agent/`.
- Shared modules stay Home Assistant-free. Never import `homeassistant` in shared modules.
- Fork links and branding point to `KecskeTech/xmeye_full_nvr_homeassistant`.
- Publish fork work to `fork`. Never push fork changes to `origin` upstream.
- Keep `custom_components/xmeye_full_nvr/manifest.json` version in sync with releases.
- **Release notes:** every new release needs notes written by the LLM. Put notes in the GitHub release body. GitHub Releases shows them. Home Assistant / HACS update dialog reads the same release body. Use short, normal, user-facing English. Say what changed and what was fixed. No secrets. Never leave release body empty.
- Agent docs use caveman style: short sentences, no fluff, payload exact. Release notes are the exception: normal English for users.

## Detailed Instructions

- [Architecture](docs/agent/architecture.md)
- [DVRIP Protocol](docs/agent/dvrip-protocol.md)
- [Panel Frontend](docs/agent/panel.md)
- [Testing](docs/agent/testing.md)
- [Release Workflow](docs/agent/release.md)
