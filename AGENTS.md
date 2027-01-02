# AGENTS.md

Guidance for coding agents working on Photo Picker for Immich. User-facing docs are in [README.md](README.md) (English) and [README.fi.md](README.fi.md) (Finnish).

## What the app does

An Electron app that browses a self-hosted Immich library, collects photos into a *photo basket*, downloads the original files to a local folder, and lets the user drag those files out into other desktop apps (typically photobook software that only accepts local files). The drag out is the core feature; everything else exists to support it.

Keep the app generic: do not name or special-case a particular target app in UI text, docs or code.

## Commands

Node.js 22 is required.

```bash
npm install
npm run dev          # development mode with hot reload
npm run typecheck    # tsc for main/preload (tsconfig.node.json) and renderer (tsconfig.web.json)
npm test             # node:test against the mock Immich server, no Electron needed
npm run build        # electron-vite build into out/
npm run dist:win     # Windows NSIS installer into dist/ (needs Windows, or Wine on Linux)
```

Run `npm run typecheck` and `npm test` before every commit. Both must pass.

**Changelog:** every user-facing change (feature, fix, behaviour change, security fix) gets a short entry under `## Unreleased` in `CHANGELOG.md`, in the same commit, under `### Added`, `### Changed`, `### Fixed` or `### Security`. Write for users, in English, without internal details. Never add a version heading by hand: the release workflow does that. Internal-only changes (refactoring, tests, CI) need no entry.

Demo video: `docs/demo/` (`demo.gif` in the READMEs, `demo.mp4`), recorded from the real app with the scripts in `docs/demo/tools/` (see its README). Re-record it when the main flow or the look of the app changes noticeably.

Mock server for manual UI testing: `node --experimental-strip-types test/mock-server.ts` serves a fake Immich 3.x API on `http://127.0.0.1:2283` with API key `test-key`. On a headless Linux machine the built app can be run under `xvfb-run` and screenshotted with `webContents.capturePage()`; there is no window manager there, so minimize/restore and always-on-top cannot be verified.

## Architecture

| Process | Path | Notes |
| --- | --- | --- |
| Main | `src/main/index.ts` | Main window, all IPC handlers, the drag out, settings migration |
| Main | `src/main/immich.ts` | Immich API client. No Electron imports, so tests can use it directly |
| Main | `src/main/basket.ts` | Basket state (`basket.json`) and the download queue. No Electron imports |
| Main | `src/main/thumbs.ts` | `immich://thumb|preview|person/<id>` protocol and the on-disk thumbnail cache |
| Main | `src/main/settings.ts` | `settings.json` in userData; API key encrypted with `safeStorage` |
| Main | `src/main/mini.ts` | Mini basket window, Ctrl+M handling |
| Main | `src/main/updater.ts` | App updates (`electron-updater`), daily schedule in `updateSchedule.ts` |
| Main | `src/main/raw.ts` | RAW detection, embedded-JPEG extraction, EXIF writing. No Electron imports |
| Main | `src/main/icon.ts` | Window icon: `icon.ico` on Windows, `icon.png` elsewhere |
| Preload | `src/preload/` | `window.api` (typed in `api.ts`). The only bridge between UI and main |
| Renderer | `src/renderer/src/` | React 19 UI. `main.tsx` renders `<App>` or, for `#mini`, `<MiniBasket>` |
| Shared | `src/shared/` | `types.ts` (IPC types) and `i18n.ts` (translations), used by both sides |

Key rules:

- **The API key stays in the main process.** The renderer never sees it. All Immich requests, including thumbnails (via the `immich://` protocol), go through main.
- **The renderer is sandboxed** (`sandbox: true`, `contextIsolation: true`). Add new capabilities as IPC handlers in `index.ts`, expose them in `src/preload/index.ts`, and type them in `src/preload/api.ts`.
- **Drag out** is `ipcRenderer.sendSync('basket:drag')` → `event.sender.startDrag({ files })`. It must stay synchronous because the OS drag has to start inside the renderer's `dragstart` event. Only files that are fully downloaded are dragged.
- **Basket changes** are broadcast to every window (`basket:changed`), because the main window and the mini basket show the same basket.
- **Basket order:** `sortBasket()` in `src/shared/types.ts` (added or taken, asc or desc). The choice is stored in renderer `localStorage` (shared by both windows, synced with the `storage` event). The renderer passes ids to `basket:drag` in display order, and `readyPaths()` keeps that order. `takenAt` comes from Immich (`localDateTime`), fetched by `Basket.fillDates()` for items that don't have it yet.
- **Mini basket double-click:** a DOM `dblclick` anywhere except buttons, inputs and labels closes it. Clicks on the drag handle (`-webkit-app-region: drag`) never reach the DOM, so on Windows `mini.ts` hooks `WM_NCLBUTTONDBLCLK`.
- **App updates:** `electron-updater` with the GitHub provider (`publish` in `electron-builder.yml`). Only active in the packaged Windows app; the packaged macOS app uses check-only mode (below). `autoDownload` is off: the user starts the download from the update bar, then `quitAndInstall(true, true)` restarts into the new version; a downloaded update also installs on quit. The automatic check always runs 5 s after startup; while the app stays open it is re-evaluated hourly and fires when 24 h have passed since `lastUpdateCheck` (`isCheckDue()`). Errors from automatic checks are only shown in Settings. Releases must contain `latest.yml` and the `.blockmap`, and the repository must be public.
- **macOS:** the `.dmg` is universal (Apple silicon and Intel) and ad-hoc signed (`identity: '-'`, no hardened runtime, no notarization), because there is no Apple Developer ID. macOS does not let unsigned apps update themselves, so `updater.ts` runs in check-only mode there: it reads `https://api.github.com/repos/<owner>/<repo>/releases/latest` (override with `PHOTO_PICKER_RELEASES_API`), compares versions with `isNewerVersion()`, and sets `downloadUrl` (the `.dmg` asset) on the `available` state; the update bar then shows *Download* instead of *Update now*. The mini basket header has no system drag region on macOS (it would swallow the double-click): `MiniBasket.tsx` moves the window via `window.api.miniDrag()` with pointer capture. The strip is also visible over full-screen apps (`setVisibleOnAllWorkspaces`). Mac builds can only be made on macOS (the CI `macos-latest` runner).
- **Testing updates:** set `PHOTO_PICKER_UPDATE_URL=http://host/dir/` to point the updater at a generic server with a `latest.yml` (on Linux it requests `latest-linux.yml`). This works in development and under `xvfb-run`; check and download can be verified there, install only on Windows.
- **What's new:** `CHANGELOG.md` is bundled into the main process with `?raw` and parsed by `parseReleases()` from `scripts/changelog.mjs` (the same parser the release workflow uses). `notes:get` returns the releases and `unseen`; the setting `notesSeenVersion` records the version whose notes were opened or dismissed (on first run it is set to the current version for new installs, and to `''` for signed-in users so existing users see the reminder). The reminder is a small notice in the sidebar and must never open a window or dialog on its own. Unreleased entries are shown only in development. The notes are English in both UI languages.
- **RAW photos:** `isRawFile()` checks the original's MIME type and extension. The setting `rawMode` is `ask` (default), `yes` or `no`. With `ask`, the basket item gets status `choice` and nothing is downloaded until the user answers the question in the basket (`RawPrompt`, in both windows, never a popup) via `basket:chooseRaw`; "Remember my choice" writes the setting. Changing the setting applies to waiting items on the next `pump()`. Conversion does not decode RAW data: it uses Immich's `thumbnail?size=fullsize` if it is a JPEG of at least 90 % of the original's long edge (otherwise Immich has fallen back to the preview), else the largest baseline or progressive JPEG embedded in the RAW file, and writes EXIF orientation (embedded JPEG only; Immich's is already rotated) and DateTimeOriginal if the JPEG has no EXIF. Converted items have `converted: true`; the UI announces new ones once with a toast that mentions the setting. The mock server has two NEF photos (`DSC_0010`, preview only; `DSC_0011`, full size).
- **Downloads** write to `<name>.part` and rename on success. File names come from Immich's `originalFileName`, sanitised for Windows, with ` (2)` suffixes on collisions.

## Immich API

Built for Immich 3.x (tested against the 3.4.2 API shape). `ImmichClient.connect()` warns when the server's major version differs from `SUPPORTED_MAJOR`.

- Timeline: `GET /timeline/buckets`, then `GET /timeline/bucket?timeBucket=…`. The bucket response is columnar (`{ id: [...], isImage: [...], ... }`); `parseBucketAssets` also accepts the older array-of-objects shape.
- Albums: `GET /albums` returns your own albums and those shared with you (Immich 3.x; the old `?shared=` parameter is gone). The owner is the `albumUsers` entry with role `owner` (the first one); an album is `sharedWithMe` when the owner is not the user from `/users/me`.
- Album and person views reuse the timeline endpoints with `albumId` / `personId`. This works for albums shared with you too.
- Places: `GET /search/cities`, then `POST /search/metadata` with `city`.
- Originals: `GET /assets/{id}/original`.
- The app is read-only towards Immich. Do not add endpoints that modify server data.

When an endpoint changes, update `src/main/immich.ts`, the mock in `test/mock-server.ts` and the tests together.

## Translations

- Every user-facing string goes through `t()` from `src/shared/i18n.ts`, in both the main process (errors, dialogs, window titles) and the renderer. No hard-coded UI text.
- Add each new key to both `fi` and `en`. The `en` dictionary is typed against the `fi` keys, so a missing English key fails the typecheck.
- Plurals use `{ one, other }`, chosen by the `n` variable. Variables are written `{name}`.
- Language resolution: the `language` setting (`auto` | `fi` | `en`); `auto` uses the first system language and falls back to English for anything other than Finnish. The renderer gets the language synchronously from `window.api.appInfo()` before the first render.
- Dates are formatted with `dateLocale()` (`fi-FI` or `en-GB`); create `Intl` formatters lazily, not at module load.
- UI terms: *Kuvakori* / *Photo basket*, *Pienoiskori* / *Mini basket*, *Käytetty* / *Used*.

## Conventions

- TypeScript strict mode. Code, comments, test names, commit messages and workflow steps are in English. Finnish appears only in the `fi` UI dictionary and `README.fi.md`.
- Modules imported by tests (`immich.ts`, `basket.ts` and what they import at runtime) must use explicit `.ts` extensions for value imports from other project files, because the tests run on Node's type stripping without a bundler. Type-only imports need no extension.
- Keep `immich.ts` and `basket.ts` free of Electron imports.
- Update both READMEs together when behaviour that users see changes.

## Packaging and releases

- `electron-builder.yml`: keep `appId` as `fi.savolainen.immich-desktop`. It is the app's original ID, and changing it would make the installer install a second copy instead of upgrading.
- The userData folder is named after `productName`. When renaming the app, add the old name to `OLD_NAMES` in `src/main/index.ts` so settings and the basket are migrated. Changing the repository name requires updating `publish.repo` in `electron-builder.yml` and `REPO` in `src/main/updater.ts`.
- **Release:** *Actions → Release → Run workflow* on `main` with a version `X.Y.Z` (`X.Y.Z-suffix` for a pre-release), or push a tag `vX.Y.Z`. `.github/workflows/release.yml` checks the version (`package.json` needs no bump); the button makes the tag only after everything has been built, and refuses a version that exists or is not newer. It calls `build.yml`, which moves the changelog's *Unreleased* entries under the version, runs the typecheck and tests and builds both apps, and then creates the GitHub release with `Photo-Picker-for-Immich-Setup-<version>.exe`, its `.blockmap`, `latest.yml` and `Photo-Picker-for-Immich-<version>-mac.dmg`. The release notes are the changelog entries. After a full release it commits the rolled `CHANGELOG.md` to `main` (pull before your next change), but only if the released commit is still the tip of `main`; otherwise roll it by hand with `node scripts/changelog.mjs roll <version> <date>`. A release that already has files is never overwritten: delete its files first to publish again. Runs share one concurrency group: a running one is never cancelled, but GitHub keeps only one pending run, so a newer queued run replaces an older pending one. Wait for a release to finish before starting the next one.
- **Test build without a release:** *Actions → Release → Run workflow* without a version; the files are in the run's artifacts.
- **Pull requests:** `.github/workflows/build.yml` checks and builds them on both systems with a read-only token and keeps no files. Never use `pull_request_target`.
- **Dependency updates:** Dependabot (`.github/dependabot.yml`) opens a pull request at once for a known vulnerability, and weekly for new versions that are a few days old. Nothing is merged or released automatically: a hijacked package would reach the users at once. When an update changes what is shipped (`electron`, `electron-updater`, `react`, `react-dom` or what they depend on) and matters to the users, add a changelog entry and make a release; an update of a build tool can wait for the next one.
- `electronFuses` in `electron-builder.yml` turns off running the packaged app as Node.js, `NODE_OPTIONS` and `--inspect`, and lets it load only its own `app.asar`. Nothing in the app may depend on them (e.g. `child_process.fork`). They cannot be tried on Linux, so the build job starts the packaged app once on each system (*Check that the packaged app starts*) before anything is uploaded.
- **Runners:** GitHub-hosted: `windows-latest` and `macos-latest` build and test, `ubuntu-latest` publishes. The repository is public, so use only GitHub-hosted runners: anyone can open a pull request.
- Actions are pinned to commit SHAs; update the version comment with the SHA.
- The installer is not code-signed.
- Logo: `resources/logo.svg` is the master mark; `resources/logo-small.svg` is the simplified variant for 16–24 px (no white border, larger sun). `resources/icon.ico` (16–256 px, small sizes from the simplified variant) and `resources/icon.png` (1024 px) are rendered from them; regenerate both when the mark changes. In the UI the mark is drawn by `src/renderer/src/components/Logo.tsx`, which must match `logo.svg`. Colours are the five from the Immich logo: `#FA2921`, `#ED79B5`, `#FFB400`, `#18C249`, `#1E83F7`. Keep the shape original (never Immich's petal mark).

## License

The project is licensed under the PolyForm Noncommercial License 1.0.0 (`LICENSE.md`, SPDX `PolyForm-Noncommercial-1.0.0`). Keep the `Required Notice:` line at the top of `LICENSE.md`. New dependencies must have licenses that allow redistribution under these terms (MIT, BSD, Apache-2.0, ISC and similar are fine; avoid GPL/AGPL dependencies).
