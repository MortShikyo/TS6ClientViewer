# TS6 Reactive Overlay

A TeamSpeak 6 overlay that is intended to work like Reactive by fugi tech for discord, just instead with Teamspeak 6.
Just set your nickname and it tracks you across channel moves. Built on the original TS6ClientViewer by ZockerAxel.

## Features

- **Auto-follow** — always shows the channel of the user whose nickname you entered. No need to pick channels manually.
- **Reactive mode** — change between original look as made by ZockerAxel and my Reactive-like version.
- **Avatar Manager** — upload custom idle/talking images per user with a square crop tool.
- **Hide Myself** — removes your own client from the overlay.
- **Dark / Light theme** — for those who like flashbangs and those smombies out there.
- **Names toggle** — show or hide nicknames under avatars.
- **Avatar size** — slider to resize all avatars.
- **OBS-ready** — generated URL works as a Browser Source.

## Downloads

Grab the latest release from the [Releases](https://github.com/Fabi/TS6ClientViewer/releases) page:

| File | Description |
|---|---|
| `TS6 Reactive Overlay Setup 1.0.0.exe` | Installer — adds start menu shortcut, uninstaller |
| `TS6 Reactive Overlay-1.0.0-portable.exe` | Portable — no install, run from anywhere |

## Quick Start

1. Launch the app (installer or portable).
2. Allow TeamSpeak RemoteApp access when prompted.
3. Open the settings panel (top-right gear or interface button).
4. Set **My Nickname** to your TeamSpeak nickname.
5. Adjust Reactive, Names, Avatar Size, or Dark Theme to your liking.
6. Use the generated OBS URL in a Browser Source if you want the overlay in OBS.

## Avatar Manager

- Select a user from the dropdown or click **Scan Server** to auto-detect everyone.
- Upload idle and talking images — they get cropped to a square before saving.
- Use **Export Config** / **Import Config** to transfer avatar settings between setups.

## Building from Source

```bash
npm install
npm run dist:win    # produces installer + portable in release/
npm start           # run locally for testing
```

## License

ISC — originally forked from [ZockerAxel/TS6ClientViewer](https://github.com/ZockerAxel/TS6ClientViewer).
