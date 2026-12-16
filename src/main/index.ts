import { app, BrowserWindow, dialog, ipcMain, nativeImage, session, shell, type WebContents } from 'electron'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveLang, setLang, t } from '../shared/i18n'
import { isValidId, type AppInfo, type ConnectionResult, type ReleaseNotes, type DragResult, type SettingsUpdate, type TimelineFilter } from '../shared/types'
import { Basket } from './basket'
import { ImmichClient, ImmichError, isInsecureHttpUrl } from './immich'
import changelogText from '../../CHANGELOG.md?raw'
import { parseReleases } from '../../scripts/changelog.mjs'
import { windowIcon } from './icon'
import { attachMain, bindMiniShortcut, closeMini, miniDragEnd, miniDragMove, miniDragStart, isMiniOpen, openMini } from './mini'
import { getApiKey, getNotesSeen, getSettings, setNotesSeen, updateSettings } from './settings'
import { cachedThumbPath, pruneCache, registerProtocol, registerSchemePrivileges } from './thumbs'
import { checkForUpdates, downloadUpdate, getUpdateState, initUpdater, installUpdate } from './updater'

registerSchemePrivileges()

// Also protects the mini basket and any other windows.
app.on('web-contents-created', (_e, contents) => guardWebContents(contents))

let win: BrowserWindow | null = null
let client: ImmichClient | null = null
let basket: Basket | null = null

/** The app's earlier names, newest first. The name determines the settings folder. */
const OLD_NAMES = ['Immich Desktop']

/**
 * Moves settings and the basket over from an old name's folder if the new one has none yet. On
 * Windows the API key encryption is per user, so the saved key also works in the new folder.
 */
function migrateFromOldName(): void {
  const newDir = app.getPath('userData')
  if (existsSync(join(newDir, 'settings.json'))) return
  const oldDir = OLD_NAMES.map((n) => join(app.getPath('appData'), n)).find(
    (d) => d !== newDir && existsSync(join(d, 'settings.json'))
  )
  if (!oldDir) return
  mkdirSync(newDir, { recursive: true })
  for (const name of ['settings.json', 'basket.json']) {
    const from = join(oldDir, name)
    if (existsSync(from)) {
      try {
        copyFileSync(from, join(newDir, name))
      } catch {
        /* migration failed: start fresh */
      }
    }
  }
}

/** Sets the main process language from the setting or the system language. */
function applyLanguage(): void {
  const system = app.getPreferredSystemLanguages().at(0) ?? app.getLocale()
  setLang(resolveLang(getSettings().language, system))
}

/** Creates the client from the saved settings. Returns null if the address or key is missing. */
function rebuildClient(): ImmichClient | null {
  const s = getSettings()
  const key = getApiKey()
  client = s.serverUrl && key ? new ImmichClient(s.serverUrl, key) : null
  return client
}

function requireClient(): ImmichClient {
  if (!client) throw new Error(t('err.notConnected'))
  return client
}

// Small grey square used as the drag icon when no thumbnail is cached.
const FALLBACK_ICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAL0lEQVR4nO3OIQEAAAgDMGKjCUFdiHEzMb/q2UsqAQEBAQEBAQEBAQEBAQGBdOABU+s8lxZWcUkAAAAASUVORK5CYII='

/**
 * Addresses the app's windows may navigate to: the Vite server in development,
 * only the app's own index.html in production. Everything else is blocked.
 */
function isAllowedAppUrl(url: string): boolean {
  const dev = process.env.ELECTRON_RENDERER_URL
  if (dev) return url === dev || url === `${dev}/` || url.startsWith(`${dev}#`)
  return url === pathToFileURL(join(__dirname, '../renderer/index.html')).toString()
}

/**
 * The same protection for every webContents: new windows are denied (links go to the
 * default browser) and navigation anywhere except the app's own address is blocked.
 */
function guardWebContents(contents: WebContents): void {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (!isAllowedAppUrl(url)) event.preventDefault()
  })
  // No webviews, even if the renderer were compromised (webviewTag is off as well).
  contents.on('will-attach-webview', (event) => event.preventDefault())
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: t('app.name'),
    icon: windowIcon,
    backgroundColor: '#14161a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true
    }
  })
  bindMiniShortcut(win.webContents)
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  attachMain(win)
  win.on('closed', () => {
    win = null
  })
}

/** Sends a message to every window (main window and mini basket). */
function broadcast(channel: string, payload: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(channel, payload)
  }
}

/** Filters IPC id input: only ids of the allowed shape get through. */
function cleanIds(ids: unknown): string[] {
  return Array.isArray(ids) ? ids.filter(isValidId) : []
}

function registerIpc(): void {
  ipcMain.on('app:info', (event) => {
    const info: AppInfo = {
      lang: resolveLang(getSettings().language, app.getPreferredSystemLanguages().at(0) ?? app.getLocale()),
      platform: process.platform,
      version: app.getVersion()
    }
    event.returnValue = info
  })

  ipcMain.handle('settings:get', () => getSettings())

  // Release notes, bundled from CHANGELOG.md at build time. `unseen` is true after an update until
  // the user opens the notes or dismisses the reminder.
  ipcMain.handle('notes:get', (): ReleaseNotes => {
    const version = app.getVersion()
    let seen = getNotesSeen()
    if (seen === null) {
      // First run with this feature: a new install has nothing to announce, but an existing user
      // (already signed in) has just updated from an older version.
      seen = getSettings().serverUrl ? '' : version
      setNotesSeen(seen)
    }
    const releases = parseReleases(changelogText).filter((r) => r.version !== null || !app.isPackaged)
    const unseen = seen !== version && releases.some((r) => r.version === version)
    return { version, unseen, releases }
  })
  ipcMain.handle('notes:seen', () => setNotesSeen(app.getVersion()))

  ipcMain.handle('settings:update', (_e, update: SettingsUpdate) => {
    const before = getSettings().language
    const s = updateSettings(update)
    if (update.serverUrl !== undefined || update.apiKey !== undefined) {
      rebuildClient()
      basket?.pump()
      void basket?.fillDates()
    }
    // A new RAW setting applies to photos already waiting for a choice.
    if (update.rawMode !== undefined) basket?.pump()
    if (s.language !== before) {
      // Language changed: reload the windows in the new language.
      applyLanguage()
      win?.setTitle(t('app.name'))
      setImmediate(() => {
        for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.reload()
      })
    }
    return s
  })

  // Tests the connection before the settings are saved.
  ipcMain.handle('connection:test', async (_e, serverUrl: string, apiKey: string) => {
    // Never send the key to an unencrypted address, not even for the test request.
    if (isInsecureHttpUrl(serverUrl)) throw new Error(t('err.insecureHttp'))
    const key = apiKey || getApiKey() || ''
    return new ImmichClient(serverUrl, key).connect()
  })

  ipcMain.handle('connection:info', async (): Promise<ConnectionResult> => {
    try {
      return { ok: true, info: await requireClient().connect() }
    } catch (e) {
      return { ok: false, status: e instanceof ImmichError ? e.status : 0, message: (e as Error).message }
    }
  })

  ipcMain.handle('settings:chooseFolder', async () => {
    if (!win) return null
    const res = await dialog.showOpenDialog(win, {
      title: t('dialog.chooseFolder'),
      defaultPath: getSettings().folder,
      properties: ['openDirectory', 'createDirectory']
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('timeline:buckets', (_e, f: TimelineFilter) => requireClient().timeBuckets(f))
  ipcMain.handle('timeline:bucket', (_e, b: string, f: TimelineFilter) => requireClient().timeBucket(b, f))
  ipcMain.handle('timeline:all', async (_e, f: TimelineFilter) => (await requireClient().allTimelineAssets(f)).map((a) => a.id))
  ipcMain.handle('albums:list', () => requireClient().albums())
  ipcMain.handle('people:list', () => requireClient().people())
  ipcMain.handle('places:cities', () => requireClient().cities())
  ipcMain.handle('places:cityAssets', (_e, city: string) => requireClient().cityAssets(city))
  ipcMain.handle('asset:details', (_e, id: string) => {
    if (!isValidId(id)) throw new Error(t('err.invalidId'))
    return requireClient().assetDetails(id)
  })

  ipcMain.handle('basket:list', () => basket?.list() ?? [])
  ipcMain.handle('basket:add', (_e, ids: string[]) => basket?.add(cleanIds(ids)) ?? 0)
  ipcMain.handle('basket:remove', (_e, ids: string[]) => basket?.remove(cleanIds(ids)))
  ipcMain.handle('basket:retry', (_e, ids: string[]) => basket?.retry(cleanIds(ids)))
  ipcMain.handle('basket:clear', async () => {
    if (!win || !basket) return null
    const count = basket.list().length
    if (!count) return { removedItems: 0, deletedFiles: 0 }
    const choice = await dialog.showMessageBox(win, {
      type: 'question',
      title: t('dialog.clear.title'),
      message: t('dialog.clear.message', { n: count }),
      detail: t('dialog.clear.detail'),
      buttons: [t('dialog.clear.keep'), t('dialog.clear.delete'), t('common.cancel')],
      defaultId: 0,
      cancelId: 2
    })
    if (choice.response === 2) return null
    return basket.clear(choice.response === 1)
  })
  ipcMain.handle('basket:openFolder', () => shell.openPath(getSettings().folder))

  // Drag out: the UI starts the drag, and the main process hands the real files to the OS.
  ipcMain.on('basket:drag', (event, ids: string[]) => {
    const result: DragResult = { dragged: 0, skipped: 0 }
    if (!basket) {
      event.returnValue = result
      return
    }
    const ready = basket.readyPaths(cleanIds(ids))
    result.skipped = ready.skipped
    if (ready.paths.length) {
      const firstId = ready.ids.find((id) => cachedThumbPath(id))
      const thumb = firstId ? cachedThumbPath(firstId) : null
      let icon = thumb ? nativeImage.createFromPath(thumb) : nativeImage.createEmpty()
      if (icon.isEmpty()) icon = nativeImage.createFromDataURL(FALLBACK_ICON)
      else icon = icon.resize({ width: 72 })
      event.sender.startDrag({ file: ready.paths[0], files: ready.paths, icon })
      result.dragged = ready.paths.length
      // The outcome of the drag (dropped or cancelled) is not reported, so the photo is
      // marked as dragged right away. The user can clear the mark.
      basket.markDragged(ready.ids)
    }
    event.returnValue = result
  })
  // RAW photos waiting for a choice: convert to JPG or keep. "Remember" saves it as the setting.
  ipcMain.handle('basket:chooseRaw', (_e, convert: boolean, remember: boolean) => {
    if (remember) updateSettings({ rawMode: convert ? 'yes' : 'no' })
    basket?.chooseRaw(Boolean(convert))
  })
  ipcMain.handle('basket:resetDragged', (_e, ids?: string[]) => basket?.resetDragged(ids === undefined ? undefined : cleanIds(ids)))

  // Updates
  ipcMain.handle('update:get', () => getUpdateState())
  ipcMain.handle('update:check', () => checkForUpdates(true))
  ipcMain.handle('update:download', () => downloadUpdate())
  ipcMain.handle('update:install', () => installUpdate())

  // Mini basket
  ipcMain.handle('mini:open', () => {
    if (win) openMini(win)
  })
  ipcMain.handle('mini:close', () => closeMini())
  ipcMain.handle('mini:isOpen', () => isMiniOpen())
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  ipcMain.on('mini:dragStart', (_e, x: unknown, y: unknown) => miniDragStart(num(x), num(y)))
  ipcMain.on('mini:dragMove', (_e, x: unknown, y: unknown) => miniDragMove(num(x), num(y)))
  ipcMain.on('mini:dragEnd', () => miniDragEnd())
}

app.whenReady().then(() => {
  migrateFromOldName()
  applyLanguage()
  // The app uses no web permissions (camera, microphone, notifications, clipboard, …): deny all.
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  rebuildClient()
  registerProtocol(
    () => client,
    () => getSettings().cacheMb
  )
  basket = new Basket({
    dataDir: app.getPath('userData'),
    getFolder: () => getSettings().folder,
    getClient: () => client,
    onChange: (items) => broadcast('basket:changed', items),
    getRawMode: () => getSettings().rawMode
  })
  registerIpc()
  createWindow()
  initUpdater({
    onChange: (state) => broadcast('update:changed', state),
    beforeInstall: () => basket?.flush()
  })
  basket.pump()
  void basket.fillDates()
  pruneCache(getSettings().cacheMb).catch(() => undefined)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => basket?.flush())

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
