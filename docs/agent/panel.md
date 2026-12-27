# Panel Frontend Guidelines

## Overview
The panel is a plain web component in `custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js`. It has no build step and runs in both Home Assistant and the standalone app. Settings are in `xmeye-full-nvr-settings.js`.

## Structure
- One shadow root with four views: `live`, `events`, `cam`, `settings`.
- `leave()` tears down the current view; `paint()` redraws controls, track, and list.
- One click listener on `.app`; buttons declare behavior with `data-*` attributes and `data-act`.
- `this.$$(sel)` / `this.$()` are shadow-root helpers.
- Live video uses HA `camera/webrtc/*`, falling back to `camera/stream` HLS.
- Recordings use hls.js (`hls.light.min.js`), native HLS on Safari.

## Styling
- Colours are CSS variables with light/dark sets in `LIGHT` and `DARK`.
- Theme follows HA's `hass.themes.darkMode` or system preference in standalone.
- The player control bar is always dark; controls inside `.ctl` use light text.
- Mobile layout is driven by a container query at `NARROW = 820` px, not window width.
- Use `aria-pressed`, `aria-label`, and `title` on toggle buttons.

## Player Controls
- Playback speeds are `SPEEDS = [1, 2, 4, 8, 16]`; active speed is `aria-pressed`.
- Speed buttons sit side by side in `.spd` at the bottom-left of the player; `data-speed` sets the value.
- `setSpeed()` restarts playback only when the server-side speed (`>= 4`) changes; otherwise it updates `playbackRate`.
- On narrow layouts `.ctl` is hidden and `.ctl2` shows controls plus the speed row.
- Avoid `24×` or other unsupported speeds; the NVR lags at high rates.

## Behavior Rules
- Keep `xmeye_full_nvr/play` command speed validation in sync with `SPEEDS`.
- Snapshot/event thumbnails are cached as object URLs; preserve existing canvas stills behavior.
- Do not introduce a bundler or framework dependency.
- Keep standalone compatibility: no HA-only APIs in shared panel code unless guarded by the stand-in `hass` object.
