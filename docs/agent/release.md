# Release Workflow Guidelines

## Overview
This repository is the `KecskeTech` RSA fork. Upstream changes should not be pushed to `origin`; publish fork work to `fork` (`KecskeTech/xmeye_full_nvr_homeassistant`).

## Versioning
- Current version lives in `custom_components/xmeye_full_nvr/manifest.json`.
- Bump the patch/minor version for user-facing changes unless the user requests a specific version.
- Keep `README.md` user-facing feature notes in sync when behavior changes.
- The standalone app has its own `standalone/xmeye_app/__init__.py` version; do not change it unless the standalone app is also released.

## Release Steps
1. Update docs/links to the fork repo (`KecskeTech/xmeye_full_nvr_homeassistant`) when relevant.
2. Run syntax and shared-module checks from [testing.md](testing.md).
3. Commit with a concise English commit message.
4. Push to fork:
   ```bash
   git push fork rsa-login:main
   git push fork rsa-login
   ```
   (The fork currently keeps `main` and `rsa-login` in sync.)
5. Create a tag and GitHub release:
   ```bash
   git tag -f vX.Y.Z
   git push fork vX.Y.Z
   ~/.local/bin/gh release create vX.Y.Z -R KecskeTech/xmeye_full_nvr_homeassistant \
     --title "vX.Y.Z - <short title>" --notes "<notes>"
   ```
   Add `--latest` on the newest release if it should be marked Latest.
6. If the user has a live Home Assistant install, verify the Marketplace/HACS can see the release and test the panel in HA.

## Notes
- In this environment `gh` is installed at `~/.local/bin/gh`; use `-R KecskeTech/xmeye_full_nvr_homeassistant` if the local git remote is not configured as default.
- Never expose tokens or credentials in release notes, logs, or chat.
