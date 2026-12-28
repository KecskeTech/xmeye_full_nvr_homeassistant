# Release Workflow Guidelines

## Overview

This repo is the `KecskeTech` RSA fork. Never push fork changes to `origin` upstream. Publish fork work to `fork` (`KecskeTech/xmeye_full_nvr_homeassistant`).

## Versioning

- Current version lives in `custom_components/xmeye_full_nvr/manifest.json`.
- Bump patch/minor version for user-facing changes unless user requests a version.
- Keep `README.md` user-facing feature notes in sync when behavior changes.
- Standalone app has its own version in `standalone/xmeye_app/__init__.py`. Do not change it unless standalone app also released.

## Release Notes Rule

Every release must have release notes written by the LLM.

- Put notes in GitHub release body (`gh release create ... --notes`). GitHub Releases shows them.
- Home Assistant / HACS update dialog reads the same GitHub release body. Notes must make sense to users there.
- Write short, normal, user-facing English. Not caveman.
- Say what changed and what was fixed. Mention user-visible behavior.
- No secrets, tokens, passwords, or internal logs.
- Never create release with empty body.

Template:

```text
## What changed
- ...

## Fixes
- ...
```

## Release Steps

1. Update docs/links to fork repo when relevant.
2. Run syntax and shared-module checks from [testing.md](testing.md).
3. Update `manifest.json` version.
4. Commit with concise English commit message.
5. Push to fork:
   ```bash
   git push fork rsa-login:main
   git push fork rsa-login
   ```
   Fork currently keeps `main` and `rsa-login` in sync.
6. Create tag and GitHub release with LLM-written release notes:
   ```bash
   git tag -f vX.Y.Z
   git push fork vX.Y.Z
   ~/.local/bin/gh release create vX.Y.Z -R KecskeTech/xmeye_full_nvr_homeassistant \
     --title "vX.Y.Z - <short title>" --notes "<release notes>"
   ```
   Add `--latest` on newest release.
7. If user has live Home Assistant install, verify Marketplace/HACS sees release and test panel in HA.

## Notes

- `gh` is at `~/.local/bin/gh`. Use `-R KecskeTech/xmeye_full_nvr_homeassistant` if local git remote is not default.
- Never expose tokens or credentials in release notes, logs, or chat.
