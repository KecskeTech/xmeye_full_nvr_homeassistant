# Panel Frontend Guidelines

## Overview

Panel is a plain web component in `custom_components/xmeye_full_nvr/frontend/xmeye-full-nvr-panel.js`. No build step. Runs in both Home Assistant and standalone app. Settings live in `xmeye-full-nvr-settings.js`.

## Structure

- One shadow root. Four views: `live`, `events`, `cam`, `settings`.
- `leave()` tears down current view. `paint()` redraws controls, track, list.
- One click listener on `.app`. Buttons use `data-*` and `data-act`.
- `this.$$(sel)` / `this.$()` are shadow-root helpers.
- Live video uses HA `camera/webrtc/*`. Fallback is `camera/stream` HLS.
- Recordings use hls.js (`hls.light.min.js`), native HLS on Safari.

## Styling

- Colours are CSS variables. Light/dark sets live in `LIGHT` and `DARK`.
- Theme follows HA `hass.themes.darkMode` or system preference in standalone.
- Player control bar is always dark. Controls inside `.ctl` use light text.
- Mobile layout uses container query at `NARROW = 820` px. Not window width.
- Use `aria-pressed`, `aria-label`, `title` on toggle buttons.

## Player Controls

- Playback speeds: `SPEEDS = [1, 2, 4, 8, 16]`. Active speed uses `aria-pressed`.
- Speed buttons sit side by side in `.spd` at player bottom-left. `data-speed` sets value.
- `1-2x`: server stream is `1x`; browser `playbackRate` gives `1x`, `2x`.
- `4-16x`: server stream is fixed `4x` (keyframes only). Browser `playbackRate` gives `1x`, `2x`, `4x` for `4x`, `8x`, `16x`.
- `setSpeed()` restarts HLS only when crossing the `1-2x` / `4x+` boundary. `4/8/16` switch with no reload, no spinner, no new play request.
- Position and seek use `playing.speed` (server speed). Keep this mapping correct.
- On narrow layouts `.ctl` is hidden. `.ctl2` shows controls plus speed row.
- Avoid `24x` or other unsupported speeds. NVR lags at high rates.

## Behavior Rules

- Keep `xmeye_full_nvr/play` speed validation in sync with `SPEEDS`.
- Snapshot/event thumbnails cache as object URLs. Preserve canvas stills behavior.
- No bundler or framework dependency.
- Keep standalone compatibility. No HA-only APIs in shared panel code unless guarded by stand-in `hass`.
