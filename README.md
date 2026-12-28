# XMeye Full NVR for Home Assistant (RSA Fork)

[![Add to Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=KecskeTech&repository=xmeye_full_nvr_homeassistant&category=integration)
[![Validate](https://github.com/KecskeTech/xmeye_full_nvr_homeassistant/actions/workflows/validate.yml/badge.svg)](https://github.com/KecskeTech/xmeye_full_nvr_homeassistant/actions/workflows/validate.yml)
[![Original project](https://img.shields.io/badge/Original%20project-kasik96-blue.svg)](https://github.com/kasik96/xmeye_full_nvr_homeassistant)

<img src="custom_components/xmeye_full_nvr/brand/icon.png" width="96" align="right" alt="">

This fork adds **RSA/AES DVRIP login support** for newer Xiongmai / XMeye NVR firmware.
The original integration only supports the legacy MD5 login; newer firmware answers it with
`Ret 124` and needs RSA login with an AES-encrypted session. This fork falls back to RSA/AES
automatically when the NVR rejects the legacy login.

One integration for a Xiongmai / XMeye NVR:

* **Live cameras** for every NVR channel (main stream, plus a hidden sub-stream camera),
  with low-latency WebRTC through Home Assistant's built-in go2rtc.
* **Camera snapshots** for dashboard cards and entity pictures: JPEG stills come from the
  NVR's `/webcapture.jpg` sub-stream endpoint, with a DVRIP live keyframe and RTSP fallback.
* **HomeKit** without transcoding: switch cameras on in the panel's settings and pair them
  with the code shown there. A dedicated go2rtc serves them to Apple Home.
* **Motion sensors** per camera from the NVR's live alarm stream (`binary_sensor.<camera>_motion`;
  a person sensor is created disabled, for cameras that report people to the NVR).
* **NVR settings** in the panel: recording mode per camera (always / motion only / off),
  motion detection and sensitivity, disk usage and how many days the disk holds.
* **Recordings stay on the NVR.** Nothing is recorded into Home Assistant. A sidebar
  panel shows them on a timeline with people, vehicles and motion, plays them on demand
  and saves events and clips as MP4.
* **One panel for computer and phone,** light or dark like your Home Assistant theme.

![Live view of all cameras with the newest people and vehicles](docs/screenshots/grid.jpg)

| One camera: playback, timeline and events | Events of a day (light theme) |
| --- | --- |
| ![One camera playing a recording](docs/screenshots/single.jpg) | ![Events by hour with filters](docs/screenshots/events.jpg) |
| **Settings of the cameras and the NVR** | **On a phone** |
| ![Settings](docs/screenshots/settings.jpg) | <img src="docs/screenshots/phone-live.jpg" width="32%" alt="Live view on a phone"> <img src="docs/screenshots/phone-camera.jpg" width="32%" alt="One camera on a phone"> <img src="docs/screenshots/phone-events.jpg" width="32%" alt="Events on a phone"> |

<sub>The camera pictures are drawings.</sub>

**No Home Assistant?** The same panel also runs as a [standalone app](#standalone-app-without-home-assistant)
for Windows, macOS and Linux.

Talks the NVR's own DVRIP protocol (port 34567, what the XMeye app uses) for recordings
and its RTSP server (port 554) for live video. Tested on an NBD88X16S-KL-V3 NVR,
firmware V4.03.R11, with H.264 and H.265 cameras, on Home Assistant OS 2026.10.
The RSA/AES login fallback in this fork was tested on an NBD80S16S-KL NVR.

## The panel (sidebar → XMeye Full NVR)

**Live:** every camera at once (sub stream, muted). Choose the layout at the top right: all
cameras on the screen, **one** or **two** columns. A camera where the NVR sees a person or a
vehicle right now has an orange frame; one that stops sending says since when, and is connected
again by itself. Below are the newest people and vehicles. Click a camera or an event to open it.

**Events:** everything the NVR detected on a day, by hour. Pick the day and the camera, and show
only people, vehicles or motion. Events of a camera that follow each other closely are one card.

**One camera:**

* Big player: live main stream (WebRTC, sound on demand) or a recording. **Go to live** returns.
* Timeline of the day: recordings in grey; people, vehicles and motion each in their own colour.
  Click or drag to play from that moment, scroll to zoom. On a phone the timeline moves under your
  finger, and two fingers zoom. Playback goes on into the next file. The arrows next to the day
  reach every day the NVR has footage for.
* Back and forward 10 seconds, previous and next event, speed 1×, 2×, 4×, 8×, 16× (buttons at the bottom left of the player).
* The day's events with thumbnails, each with a button that saves it as an MP4. The video is
  copied as the NVR recorded it, so H.265 cameras give H.265 files (VLC, QuickTime and Windows
  play them).
* **Save a clip:** press the scissors, drag the yellow handles on the timeline to the stretch you
  want, and save it as an MP4. The NVR sends footage at about 1 MB/s, so long clips of busy cameras
  take a while.
* The other cameras below the timeline, one click away.
* Keys: space plays and pauses, ← and → jump 10 seconds, **L** live, **M** sound, **F** full
  screen, **C** clip.

The panel is light or dark like your Home Assistant theme.

**Settings** (admins): the NVR's own configuration, so the XMeye and VMS apps are not needed:

* **A page per camera:** recording (always, on motion, off or a weekly schedule; copy it to all
  cameras), what is detected and what happens then (record, push to the XMeye app, e-mail, snapshot,
  beep), Apple Home, picture (day/night, flip, mirror, backlight), name and time in the video,
  volume, and the camera's name, address and login.
* **Storage:** how many days the disk holds, what each camera uses, erasing, overwrite or stop when full, deleting old recordings, disk alarms.
* **Network:** address, DHCP and ports (the app and Home Assistant follow the NVR to its new address),
  DNS, RTSP, UPnP, XMeye cloud, push and e-mail.
* **Time and system:** device name, clock (set it from this computer or a time server), time zone and summer time, automatic
  restart, NVR screen language and video standard, firmware updates, restart.
* **Users:** add and delete users, rights, passwords. Changing the password of the user the
  integration logs in with updates the integration too.
* **Advanced:** any setting as the NVR stores it, as JSON.

Switches and lists save as soon as you change them. Connections, addresses and e-mail have an
**Apply** button.

Stored passwords (cameras, e-mail, NTP) never reach the browser; they show as `••••••••` and stay as
they are unless you type a new one. Formatting, network changes, restarts and deleting users ask
first.

The panel works on phones too: the sections are at the bottom, and the event list is below the player.

## Install

1. **Marketplace:** open **Settings → Marketplace → Add from link**, add
   `https://github.com/KecskeTech/xmeye_full_nvr_homeassistant`, then install
   **XMeye Full NVR (RSA Fork)**.
   **HACS:** add `https://github.com/KecskeTech/xmeye_full_nvr_homeassistant` as a custom
   repository (category *Integration*) and download it.
   **Manually:** copy `custom_components/xmeye_full_nvr` to `<config>/custom_components/`.
2. Restart Home Assistant, then **Settings → Devices & services → Add integration → XMeye Full NVR (RSA Fork)**.
3. Enter the NVR's host, the DVRIP port (34567), the RTSP port (554), user and password.
   The password is stored only in the config entry. If the NVR's RTSP server does not answer,
   setup says so: recordings work without it, live video does not.

**Upgrading from 0.8 or older:** 0.9 renamed the integration's domain from `xmeye` to
`xmeye_full_nvr`, so it can be installed next to the other XMeye integration in HACS. Remove the
NVR in **Settings → Devices & services**, delete the old `<config>/custom_components/xmeye`
folder, restart, and add the NVR again. Removing it first gives the cameras the same entity IDs
as before. HomeKit pairings are kept. The panel is now at `/xmeye_full_nvr`.

**Changing the address, ports or login later:** ⋮ → *Reconfigure* on the integration's page.

**Cameras stay black?** Live video needs the NVR's RTSP server (the XMeye app does not use it).
Check that it is on in the panel's *Settings → Network → Live video*, that the integration has the same
port, and that no firewall blocks it. The camera tiles say when RTSP does not answer.

**Options:** which cameras to show, and whether H.265 recordings are transcoded to H.264 for
playback. Camera names always come from the NVR: rename a camera in the panel's settings
(its page, *Connection*) and Home Assistant, the panel and HomeKit follow. The integration checks the NVR
every 2 minutes and reloads by itself when a camera is added, removed or renamed. (Before 0.7 the
options held a name per camera; channels whose name was empty stay hidden until you tick them.)

## Standalone app (without Home Assistant)

The panel (live grid, recordings, events, NVR settings and HomeKit) as a program of its own.
It needs no Home Assistant and nothing else installed.

1. Download the file for your computer from the original project's
   [latest release](https://github.com/kasik96/xmeye_full_nvr_homeassistant/releases/latest)
   (the standalone app is not changed by this fork and does not include the RSA login fallback):
   `…-windows-x64.exe`, `…-macos-arm64.zip` (Apple silicon), `…-macos-x64.zip` (Intel) or `…-linux-x64`.
2. Start it. The browser opens `http://localhost:18765`. On the first start enter the NVR's address,
   user and password (the same as in the XMeye app). The password is kept in the system keychain
   (Windows Credential Manager, macOS Keychain).
3. Close the browser whenever you like. The app keeps running with an icon in the notification area
   (Windows) or menu bar (macOS): *Open*, *Start when I log in*, *Quit*.

The first start downloads ffmpeg (about 30 MB, the static builds from the
[imageio-ffmpeg](https://pypi.org/project/imageio-ffmpeg/) wheels on PyPI) and go2rtc 1.9.14 from
GitHub. Both are pinned and checked by SHA-256. The settings, the motion event history and these
downloads live in `%APPDATA%\XMeye Full NVR` (Windows), `~/Library/Application Support/XMeye Full NVR`
(macOS) or `~/.config/xmeye-full-nvr` (Linux), with a log in `xmeye.log`.

**Other devices.** By default only the computer itself can open the app. Settings → *Access* →
*Allow other devices on the network* asks for a web password and shows the address to open on a
phone or tablet (`http://<computer's IP>:18765`). Other devices log in with that password. When
Windows asks whether go2rtc and the app may use the network, allow *private networks*: live video
uses port 18556 (TCP and UDP).

**Away from home.** Settings → *Remote access* runs a
[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/):
cloudflared connects out to Cloudflare, so nothing is opened on the router. It needs the web password
(set it under *Access*), and everyone who comes through the tunnel logs in with it; after 10 wrong
passwords an address has to wait 15 minutes.

- *Quick tunnel*: no Cloudflare account. The app shows a random `https://….trycloudflare.com` address,
  which changes every time the app starts.
- *My Cloudflare tunnel*: a fixed address on a domain you have in Cloudflare. In the dashboard:
  Zero Trust → Networks → Tunnels → *Create a tunnel* (cloudflared), copy the token from the install
  command, and add a public hostname (e.g. `cameras.example.com`) with the service
  `http://localhost:18765`. Paste the token and the hostname into the app. The token is kept in the
  keychain. You can also put
  [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/) in front of it.

WebRTC cannot pass the tunnel, so live video through it is HLS from go2rtc: a few seconds behind.
The first use downloads cloudflared 2026.10.0 from GitHub (pinned, checked by SHA-256), unless
`cloudflared` is on the PATH.

**The file is not signed.** Windows SmartScreen says *Windows protected your PC*: click
*More info → Run anyway*. macOS says the app cannot be checked: open *System Settings → Privacy &
Security* and click *Open Anyway*. The app is built from this repository by
[GitHub Actions](.github/workflows/standalone.yml).

What the standalone app does not have: the Home Assistant entities (motion sensors, cameras for
dashboards and automations). It uses its own connections to the NVR, so running it next to
the integration adds RTSP connections on the NVR.

From source: `pip install -r standalone/requirements.txt`, then `python -m xmeye_app` in
`standalone/`. `python standalone/build.py` builds the app for the platform it runs on.

## HomeKit

Home Assistant's own go2rtc runs without its HomeKit module, so the integration starts a
second go2rtc just for HomeKit. Nothing has to be installed. It uses the go2rtc that comes
with Home Assistant OS and the container image. On other installs it downloads the pinned
go2rtc 1.9.14 release from GitHub once (checked by SHA-256) into `.storage`. It listens on port 51830 (HomeKit) and 51831 (SRTP video). Only the HomeKit
pairing endpoints are reachable from the network; go2rtc's API and streams are not. It
reads the streams from the NVR with connections of its own; H.264 video is passed through.
The NVR's password is not written to its config file. HomeKit only takes H.264. For H.265 cameras
go2rtc converts the video to 1080p H.264 with ffmpeg while someone watches in the Home app
(about real time for a 2560×1440 camera on an x86 box). Each camera can also use its
**sub stream**, which is often H.264, so nothing is converted, at a lower resolution.
Sound is converted to Opus.

**Start time in the Home app.** Without preparation the stream starts when you open it: go2rtc
connects, and for H.265 cameras ffmpeg waits for the camera's next key frame before it can
convert anything. Cameras with a "smart" H.265+ codec send key frames irregularly (up to
6 s apart), so opening one can take 10–20 s. Two things help:

* **Open faster** (per camera in Settings) keeps the stream running, so Apple Home only waits
  for the next key frame (every 2 s after conversion). For an H.265 camera this means
  converting all the time: about 30 % CPU on the test box (x86) for one 2560×1440 camera.
  For H.264 cameras it only keeps the connection to the NVR open.
* In the camera's own settings, a short key-frame interval (1–2 s) and no smart codec
  (H.265+ / "smart encoding") make every viewer start faster, including the panel.

1. Panel → **Settings** → a camera → turn **Show in Apple Home** on.
2. Apple Home → **Add Accessory → More options**, pick the camera and enter the code
   shown in the panel.

The panel shows when a camera is paired and can unpair it (a new code is created). Turn a
camera off and on only when needed: go2rtc restarts on every change, which interrupts
pairing in progress.

## Recording time and disk

The panel's settings show how many days the disk holds. That figure is disk size ÷
(sum of the cameras' bitrates). *Motion only* recording for quiet cameras, or a lower
bitrate in a camera's own settings, makes it last longer.

## H.265 cameras

* **Recordings:** browsers that decode H.265 (Safari, Chrome/Edge with hardware decoding)
  get the video unchanged. For others the integration converts it to H.264 (libx264, about
  3× real time at 2560×1440 on an x86 Home Assistant box). Turn that off in the integration
  options if no browser of yours needs it.
* **Live:** WebRTC in the browser carries H.265 only where the browser supports it (Safari,
  recent Chrome with hardware decoding). The grid uses the sub stream, which is often H.264.
* **HomeKit:** converted to H.264, see above. Apple's newer camera spec (the *HomeKit Secure
  Video Open Source Compatibility Guide*, a developer preview from June 2026, tvOS 27 hubs)
  adds H.265. go2rtc does not support it yet (only an experimental pull request,
  AlexxIT/go2rtc#2343). The integration will switch to it once go2rtc ships it.

## HomeKit Secure Video (recording to iCloud)

Not supported yet. HomeKit Secure Video needs the camera accessory to provide a recording stream
and motion to the home hub. The official go2rtc release (1.9.15) only does live view.
HKSV exists only in that experimental pull request and in forks. The integration
already has the motion events (from the NVR's alarm stream) to feed it. HKSV is planned for
when go2rtc supports it. Until then the recordings stay on the NVR and play in the panel.

## How playback works

Starting playback logs in to the NVR and downloads the file from the requested second
(`OPPlayBack` `DownloadStart`). The integration strips the NVR's frame headers, wraps
the H.264 in MPEG-TS, and HA's ffmpeg turns it into HLS (video copied, G.711 → AAC). Short
clips start in about 2 s. A 2560×1440 stream downloads about 2.5× faster than real time.
The segments sit in a temporary directory only while someone is watching. They are
deleted 2 minutes after the last request, and at shutdown and startup.

Video timing comes from the NVR's per-I-frame time stamps (the frame rate in the header
is not always right). For 1–2× the browser speeds up playback. From 4× the server sends
only key frames on a compressed time line. The fast stream is always a 4× session; 8×
and 16× use the browser's playback rate on top, so switching among 4×, 8× and 16× does
not restart the stream. Crossing between 1–2× and 4×+ starts a new HLS session.
Downloads from the NVR run at about 1 MB/s, so the real top speed is about
8 Mbit/s ÷ the camera's bitrate: a 0.5 Mbit/s camera can reach 16×, a 5 Mbit/s camera
about 1.5×.

Thumbnails are the first I-frame two seconds into an event (one short download each).
They are kept in memory, and the newest events' are made before anyone opens the panel.

Motion events come from the NVR's live alarm stream and are stored in Home Assistant (times
only, 14 days). For the time before that, short motion-tagged files are used. Long `[M]`
files from continuous recording don't say when the motion happened.

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the protocol details and the design.

## Test without an NVR

```
python tools/mock_nvr.py some-recording.xm --port 34599   # login admin / test
```

Add the integration with host `127.0.0.1`, port `34599`. The mock lists a recording every
10 minutes on channels 1 and 9 and streams the given file (any file in the NVR's frame
format) for every download. It has no RTSP server, so live tiles stay empty.

## Caveats

* Seeking inside a recording works within what has already been downloaded. Clicking
  the timeline starts a new download at that point instead.
* Fast playback is limited by the NVR's download speed (see above).
* Only H.264 has been tested. The H.265 path (copy with `hvc1` tag, or libx264
  transcode) is untested.

## Support

The integration is free. The original project is maintained by
[kasik96](https://github.com/kasik96/xmeye_full_nvr_homeassistant); this fork adds RSA/AES
DVRIP login support for newer NVR firmware.

## Third-party code

`custom_components/xmeye_full_nvr/frontend/hls.light.min.js` is [hls.js](https://github.com/video-dev/hls.js)
1.5.20, Apache License 2.0 (see `hls.js.LICENSE`).
