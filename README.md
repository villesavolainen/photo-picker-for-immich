<p align="center"><img src="resources/logo.svg" width="112" height="112" alt="Photo Picker for Immich logo"></p>

# Photo Picker for Immich

*[Suomeksi](README.fi.md)*

A desktop app for picking photos from your self-hosted [Immich](https://immich.app) library and dragging the **original files** straight into another desktop app, such as photobook software, a print-ordering app or a layout tool.

<p align="center"><a href="docs/demo/demo.mp4"><img src="docs/demo/demo.gif" width="960" alt="Demo: browsing an Immich library, adding photos to the basket, and dragging them from the mini basket into a photobook editor"></a></p>
<p align="center"><sub>A 50-second demo. <a href="docs/demo/demo.mp4">Full-quality video</a>. The photobook editor in the video is an example app.</sub></p>

## The problem it solves

Many desktop apps, photobook and print-ordering software in particular, only take photos as local files: you drag them in from File Explorer or pick them from a folder. When your library lives on an Immich server, getting photos into such an app is a chore:

1. Find the photos in Immich in the browser.
2. Download them one by one, or as a zip archive you then have to extract.
3. Find the downloaded files again in File Explorer.
4. Finally drag them into the app.

Dragging a photo straight from the Immich web page doesn't help: you get a low-resolution preview or a link, not the original file.

Photo Picker removes the middle steps. You browse your library the same way as in Immich, collect photos into a **photo basket**, and the app downloads the originals in the background. From the basket you drag them into the other app as real files, exactly as if they came from File Explorer.

## Features

- **Views:** timeline (months load as you scroll, jump to any year), albums (your own and those other users have shared with you; filter *All / Mine / Shared with me*, with the owner's name on shared albums), named people, and places by city.
- **Selection:** click, Ctrl+click, Shift+click, *Select day*, *Select month*, Ctrl+A and Esc. Add a whole album or all photos of a person with one button.
- **Photo basket:** downloads the originals three at a time, shows progress and survives restarts. You can also drag photos from the gallery onto the basket. Sort the basket by the order photos were added or by the date they were taken, oldest or newest first; photos are dragged out in the order shown.
- **Drag out:** drag a single photo, the selected ones or all ready photos into another app. Photos still downloading are left out, and the app tells you so. Photos you have dragged are dimmed and marked *Used*.
- **Mini basket:** press **Ctrl+M** or the *Mini basket* button and the app shrinks into a narrow strip at the right edge of the screen that always stays on top. Keep the target app full screen underneath and drag photos from the strip directly onto it. The strip can be moved and resized, and its position is remembered. Used photos can be hidden. Return to the full view with the *Full view* button at the top, Ctrl+M, a double-click anywhere in the strip, or the taskbar.
- **RAW photos:** camera RAW files (NEF, CR2, CR3, ARW, DNG, RAF, ORF, RW2 and others) are recognised in the basket. Most other apps cannot open them, so the app can convert them to JPG. The setting *RAW photos: convert to JPG?* in Settings is *Ask* (default), *Yes* or *No*. With *Ask*, the basket shows a question the first time RAW photos are added, with *Remember my choice* to save the answer as the setting. Converted photos are marked *NEF → JPG*, and a short message says when photos have been converted. The JPG is Immich's full-size image when the server has generated one, otherwise the full-size JPEG that the camera stores inside the RAW file; the photo's orientation and date taken are kept.
- **Preview:** double-click a photo; the arrow keys browse.
- **Refresh:** the *Refresh* button in the sidebar (or **F5**) loads new albums and photos from the server without restarting the app. An open album, person or place stays open.
- **Automatic updates:** the app checks for a new version every time it starts and once a day while it stays open (you can turn this off) or when you click *Check now* in Settings. When one is found, a bar at the top offers *Update now*; after the download, *Restart and update* installs it. A downloaded update is also installed when you close the app. On macOS the app tells you about the new version and links to the download, but does not install it itself (see below).
- **What's new:** after an update, a small reminder in the sidebar links to the release notes. Nothing opens by itself. The notes for every version are always available under *Settings → Updates → Release notes*, or by clicking the version number at the bottom of the sidebar.
- **Languages:** English and Finnish. The app follows the system language and falls back to English if the system language is not supported. You can change the language in Settings.
- **Security:** the API key is encrypted with the operating system's own encryption and never leaves the app's main process; the settings file is readable only by your user account. The server address must use HTTPS (plain HTTP is only allowed for local addresses). If the OS offers no encryption (e.g. Linux without a keyring), the key is stored unencrypted and the app warns you about it. Thumbnails are cached on disk (2 GB by default).

The app only reads from Immich: it never uploads, edits or deletes anything on the server. Videos are skipped.

## Getting started

1. Download the app from [Releases](../../releases):
   - **Windows:** `Photo-Picker-for-Immich-Setup-*.exe`. Run it. The installer is not code-signed. If Windows shows "Windows protected your PC", choose **More info → Run anyway**.
   - **macOS:** `Photo-Picker-for-Immich-*-mac.dmg` (one app for Apple silicon and Intel Macs). Open it and drag the app to *Applications*. The app is not signed with an Apple Developer ID, so the first time macOS says it cannot verify the app: close the message, open **System Settings → Privacy & Security**, and choose **Open Anyway** next to Photo Picker for Immich.
2. Create a user API key in Immich (see below).
3. Start the app and enter your Immich server address and the API key.

Downloaded originals go to `Pictures\Photo Picker` (macOS: `Pictures/Photo Picker`) by default. You can change the folder in Settings.

### API key

Create a user API key in Immich: your profile → **Account Settings → API Keys**. Read-only permissions are enough:

- assets: `asset.read`, `asset.view`, `asset.download`
- albums: `album.read`
- people: `person.read`
- user: `user.read` (shows your name in the app; optional)

The exact permission names are shown in Immich's API key dialog. The app is built for Immich 3.x and tested against the 3.4.2 API.

## Known limitations

- Windows and macOS are supported. The macOS app is unsigned: it needs **Open Anyway** once, and updates are downloaded and installed by hand (drag the new app to *Applications* to replace the old one). macOS may ask once after each update whether the app may use its saved key in the keychain; choose *Always Allow*.
- On macOS the mini basket is moved by its header like on Windows; double-click the header (or anywhere in the strip) to return to the full view.
- Whether a target app accepts HEIC photos depends on that app.
- The app can't tell whether a drag was dropped or cancelled, so a photo is marked *Used* as soon as you start dragging it. Click the mark to clear it, or use *Reset marks*.
- Some target apps only reference the files instead of copying them. Keep the basket folder until you are done with the project.

## Development

Requires Node.js 22.

```bash
npm install
npm run dev          # run the app in development mode
npm test             # tests against a mock Immich server
npm run typecheck
npm run dist:win     # Windows installer into dist/
npm run dist:mac     # macOS .dmg into dist/ (on a Mac)
```

To try the UI without a real server, start the mock server: `node --experimental-strip-types test/mock-server.ts` (address `http://127.0.0.1:2283`, API key `test-key`).

See [AGENTS.md](AGENTS.md) for architecture notes and conventions.

## Releases

GitHub Actions builds the Windows installer and the macOS app on GitHub's Windows and Mac runners, and publishes both in one release (`.github/workflows/release.yml`):

- **Changelog:** every user-facing change is added to [CHANGELOG.md](CHANGELOG.md) under *Unreleased* as it is made.
- **Release:** *Actions → Release → Run workflow* on `main`, with the version, for example `1.1.0`. Pushing a tag such as `v1.1.0` does the same. The workflow builds the Windows installer and the macOS `.dmg`, and publishes the release automatically. The release notes are the *Unreleased* entries from the changelog, plus install instructions and a link to the full list of changes. The same notes are built into the app for its *What's new* view. After the release the workflow moves the entries under the new version in `CHANGELOG.md` and commits that to `main` (pull before your next change). It takes about 10 minutes. There is no need to update `package.json` first.
- If *Unreleased* is empty, the release gets GitHub's generated list of changes instead.
- A version with a suffix, such as `1.1.0-beta.1`, is published as a pre-release. Installed apps don't update to pre-releases.
- You can also create the release on GitHub (*Releases → Draft a new release*) with a new tag; the installer and update files are then attached to that release. If you leave its description empty, the changelog notes are filled in.
- Installed Windows apps find the new version through the release's `latest.yml`, and Mac apps through GitHub's latest-release information, so the repository and its releases must be public.
- **Test build without a release:** *Actions → Release → Run workflow* without a version. The `.exe` and the `.dmg` are in the run's *Artifacts*.
- **Pull requests** are checked and built on both systems (`.github/workflows/build.yml`). Dependabot opens them for vulnerable and outdated dependencies; nothing is merged or released automatically.

## Project structure

| Path | Contents |
| --- | --- |
| `src/main/immich.ts` | Immich API client (no Electron dependency) |
| `src/main/basket.ts` | Photo basket and the download queue for originals |
| `src/main/thumbs.ts` | `immich://` protocol for thumbnails, and the thumbnail cache |
| `src/main/settings.ts` | Settings and the encrypted API key |
| `src/main/mini.ts` | Mini basket window and Ctrl+M |
| `src/main/updater.ts` | App updates from GitHub releases (`electron-updater`) |
| `src/main/raw.ts` | RAW photo detection and conversion to JPG |
| `src/main/index.ts` | Main window, IPC and drag out (`webContents.startDrag`) |
| `src/shared/i18n.ts` | Translations (English, Finnish) |
| `src/preload/` | `window.api` exposed to the UI |
| `src/renderer/` | React UI |
| `test/` | Tests and the mock server |

## Upgrading from early test versions

Early test versions were called *Immich Desktop*. Installing Photo Picker for Immich upgrades them, and settings, the API key and the basket are moved over automatically on first start.

## License

[PolyForm Noncommercial License 1.0.0](LICENSE.md). You may use, modify and share the app for any noncommercial purpose, such as personal use, hobby projects, education and non-profit organisations. Commercial use is not permitted without separate permission from the author.
