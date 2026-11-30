// App updates from GitHub releases (electron-updater).
//
// - Automatic check: after startup and then once a day, if the setting is on.
// - Manual: "Check now" in Settings.
// - A new version is downloaded only when the user chooses "Update now". A downloaded update is
//   installed with "Restart and update", or at the latest when the app is closed.
//
// Updates work in the installed Windows app. For testing, the PHOTO_PICKER_UPDATE_URL environment
// variable points the updater at your own server (generic provider), also in development.

import { app } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { autoUpdater, NsisUpdater, type AppUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/types'
import { getLastUpdateCheck, getSettings, setLastUpdateCheck } from './settings'
import { isCheckDue, POLL_INTERVAL_MS, STARTUP_DELAY_MS } from './updateSchedule'

const OWNER = 'villesavolainen'
const REPO = 'photo-picker-for-immich'
export const RELEASES_URL = `https://github.com/${OWNER}/${REPO}/releases`

let updater: AppUpdater | null = null
let state: UpdateState = { status: 'unsupported' }
let checkIsManual = false
let notify: (s: UpdateState) => void = () => undefined
let beforeInstall: () => void = () => undefined

function setState(next: UpdateState): void {
  state = next
  notify(next)
}

/** Shortens an error to one line; a server response can be a long HTML page. */
function errorMessage(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e)
  const first = text.split('\n')[0].trim()
  return first.length > 200 ? `${first.slice(0, 200)}…` : first
}

export function getUpdateState(): UpdateState {
  return state
}

export function initUpdater(opts: { onChange(s: UpdateState): void; beforeInstall(): void }): void {
  notify = opts.onChange
  beforeInstall = opts.beforeInstall

  const testUrl = process.env.PHOTO_PICKER_UPDATE_URL
  if (testUrl) {
    updater = new NsisUpdater({ provider: 'generic', url: testUrl })
    updater.forceDevUpdateConfig = true
    // The installed app ships app-update.yml; in test mode an equivalent file is created.
    const configPath = join(app.getPath('userData'), 'test-app-update.yml')
    writeFileSync(configPath, `provider: generic\nurl: ${testUrl}\n`)
    updater.updateConfigPath = configPath
  } else if (process.platform === 'win32' && app.isPackaged) {
    // Releases come from GitHub; owner and repo are set under publish in electron-builder.yml.
    updater = autoUpdater
  }
  if (!updater) {
    state = { status: 'unsupported' }
    return
  }

  updater.autoDownload = false
  updater.autoInstallOnAppQuit = true
  updater.allowPrerelease = false
  updater.logger = null

  updater.on('update-available', (info) => {
    setState({ status: 'available', version: info.version, notesUrl: `${RELEASES_URL}/tag/v${info.version}` })
  })
  updater.on('update-not-available', () => {
    setState({ status: 'none', lastCheck: Date.now(), manual: checkIsManual })
  })
  updater.on('download-progress', (p) => {
    if (state.status === 'downloading') setState({ ...state, percent: Math.floor(p.percent) })
  })
  updater.on('update-downloaded', (info) => {
    setState({ status: 'ready', version: info.version })
  })
  // Errors are handled in the catch blocks of checkForUpdates and downloadUpdate.
  updater.on('error', () => undefined)

  state = { status: 'idle', lastCheck: getLastUpdateCheck() }
  // Every start checks; while the app stays open, it checks again once a day.
  setTimeout(() => maybeAutoCheck(true), STARTUP_DELAY_MS)
  setInterval(() => maybeAutoCheck(false), POLL_INTERVAL_MS)
}

/** Automatic check, if enabled: at startup always, later when a day has passed since the last one. */
function maybeAutoCheck(atStartup: boolean): void {
  if (!updater || !getSettings().autoUpdate) return
  if (state.status === 'downloading' || state.status === 'ready' || state.status === 'checking') return
  if (atStartup || isCheckDue(getLastUpdateCheck(), Date.now())) void checkForUpdates(false)
}

export async function checkForUpdates(manual: boolean): Promise<UpdateState> {
  if (!updater) return state
  if (state.status === 'checking' || state.status === 'downloading' || state.status === 'ready') return state
  checkIsManual = manual
  setState({ status: 'checking', manual })
  try {
    await updater.checkForUpdates()
    setLastUpdateCheck(Date.now())
    // No event fired (e.g. updates are disabled): treat it as no update.
    // The state is read through the getter because event handlers may have changed it meanwhile.
    if (getUpdateState().status === 'checking') setState({ status: 'none', lastCheck: Date.now(), manual })
  } catch (e) {
    setState({ status: 'error', message: errorMessage(e), during: 'check', manual })
  }
  return state
}

export async function downloadUpdate(): Promise<void> {
  if (!updater || state.status !== 'available') return
  const version = state.version
  setState({ status: 'downloading', version, percent: 0 })
  try {
    await updater.downloadUpdate()
    if (getUpdateState().status === 'downloading') setState({ status: 'ready', version })
  } catch (e) {
    setState({ status: 'error', message: errorMessage(e), during: 'download', manual: true })
  }
}

/** Closes the app, installs the update silently and starts the app again. */
export function installUpdate(): void {
  if (!updater || state.status !== 'ready') return
  beforeInstall()
  const u = updater
  setImmediate(() => u.quitAndInstall(true, true))
}
