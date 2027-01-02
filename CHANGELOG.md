# Changelog

All notable changes to Photo Picker for Immich. Add every user-facing change under **Unreleased** as it is made. When a version is tagged, the release workflow publishes the Unreleased entries as the release notes and moves them under the new version here.

## Unreleased

## 1.0.11 - 2027-01-02

### Security

- Requests to the Immich server no longer follow redirects, so the API key cannot be forwarded to another server by a redirect.
- Web permissions the app does not use (camera, microphone, notifications, clipboard) are now denied, the thumbnail cache and downloaded photos are created readable only by the current user, and the basket folder must be an absolute path.
- Updated components with known vulnerabilities.
- Other programs on the computer can no longer use the installed app to run their own code.
- The app windows have tighter limits on what they may load.

## 1.0.10 - 2026-12-16

### Added

- **Refresh** button in the sidebar (also **F5**) loads new albums and photos from the server without restarting the app. You stay where you are: an open album, person or place stays open and keeps its scroll position.

### Security

- Updated Electron to 45.8.0 and the update checker's version-comparison library to fixed versions.

## 1.0.9 - 2026-12-01

### Added

- Albums that other users have shared with you are shown with the owner's name (*Shared by …*), and the album list has a filter: **All**, **Mine** and **Shared with me**. The filter appears when you have albums shared with you.

## 1.0.8 - 2026-12-01

### Added

- macOS version: one app for Apple silicon and Intel Macs (`.dmg`). It is not signed with an Apple Developer ID, so it is opened once with **System Settings → Privacy & Security → Open Anyway**. The Mac app tells you when a new version is available and links to the download; it does not install updates itself.

## 1.0.7 - 2026-11-30

### Added

- Camera RAW photos (NEF, CR2, CR3, ARW, DNG, RAF, ORF, RW2 and others) can be converted to JPG, because most other apps cannot open RAW files. New setting **RAW photos: convert to JPG?** with *Ask* (default), *Yes* and *No*. With *Ask*, the basket asks the first time RAW photos are added, and **Remember my choice** saves the answer as the setting. Converted photos are marked *NEF → JPG*, and a short message says when photos have been converted. The JPG keeps the photo's orientation and date taken.

## 1.0.6 - 2026-11-30

### Changed

- The app checks for a new version every time it starts (and still once a day while it stays open), so updates show up right away. The automatic check can be turned off in Settings as before.

## 1.0.5 - 2026-11-30

### Changed

- The **Mini basket** button is now at the top of the photo basket, above the basket title and sort order, matching the mini basket where **Full view** is at the top.

## 1.0.4 - 2026-11-30

### Added

- "What's new" view with the release notes of every version. After an update a small reminder appears in the sidebar; it opens nothing by itself. The notes can be opened any time from the reminder, from **Settings → Updates → Release notes**, or by clicking the version number at the bottom of the sidebar.

### Changed

- Sharper app icon on the Windows taskbar and in Alt+Tab: the window now uses the multi-size icon, including the simplified mark made for the smallest sizes.

## 1.0.2 - 2026-11-30

### Added

- New logo and app icon: a photo lifted from a stack, in the colours of the Immich logo. Shown in the installer, Start menu, desktop shortcut and taskbar, and in the app's sidebar and sign-in screen.

## 1.0.1 - 2026-11-30

### Security

- The server address must use HTTPS. Plain HTTP is only accepted for local addresses, so the API key is never sent unencrypted.
- The settings file (with the API key) and the basket file are readable only by your user account. Settings shows a warning if the key could not be stored encrypted.
- The app windows cannot navigate away from the app's own pages.
- Downloads and thumbnails have size limits, so a misbehaving server cannot fill the disk.
- Basket data and photo ids are validated, and download file names are made safe for Windows (reserved names and overly long names).

## 1.0.0 - 2026-11-30

First public release.

### Added

- Browse your Immich library by timeline, albums, people and places.
- Photo basket: collect photos and download the originals in the background.
- Drag one, several or all ready photos out of the basket into another app, in the order shown. Sort by date added or date taken.
- Mini basket (Ctrl+M): a narrow always-on-top strip next to the target app; double-click to return.
- Photos you have dragged out are marked as used.
- Automatic updates: daily or manual check, one-click update.
- English and Finnish.
