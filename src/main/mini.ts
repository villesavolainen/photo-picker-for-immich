// Mini basket: a narrow, always-on-top window at the edge of the screen. The target app can stay
// full screen underneath, and photos are dragged from the strip straight into it.
// Opening the mini basket minimizes the main window. Restoring the main window (from the taskbar
// or with the mini basket's button) closes the mini basket.

import { BrowserWindow, screen, type Input, type WebContents } from 'electron'
import { join } from 'node:path'
import { windowIcon } from './icon'
import { t } from '../shared/i18n'
import { getMiniBounds, setMiniBounds, type Bounds } from './settings'

const DEFAULT_WIDTH = 168
const MIN_WIDTH = 132

let mini: BrowserWindow | null = null
let mainWin: BrowserWindow | null = null
let closingFromMain = false

/** Whether the saved position is still on some display (a display may have been unplugged). */
function onSomeDisplay(b: Bounds): boolean {
  return screen.getAllDisplays().some((d) => {
    const wa = d.workArea
    const ix = Math.min(b.x + b.width, wa.x + wa.width) - Math.max(b.x, wa.x)
    const iy = Math.min(b.y + b.height, wa.y + wa.height) - Math.max(b.y, wa.y)
    return ix >= 60 && iy >= 120
  })
}

/** Default position: right edge of the main window's display, full work area height. */
function defaultBounds(): Bounds {
  const display = mainWin ? screen.getDisplayMatching(mainWin.getBounds()) : screen.getPrimaryDisplay()
  const wa = display.workArea
  return { x: wa.x + wa.width - DEFAULT_WIDTH, y: wa.y, width: DEFAULT_WIDTH, height: wa.height }
}

export function isMiniOpen(): boolean {
  return Boolean(mini && !mini.isDestroyed())
}

/** Opens the mini basket and minimizes the main window. */
export function openMini(main: BrowserWindow): void {
  mainWin = main
  if (mini && !mini.isDestroyed()) {
    mini.show()
    mini.focus()
    return
  }
  const saved = getMiniBounds()
  const bounds = saved && onSomeDisplay(saved) ? saved : defaultBounds()

  mini = new BrowserWindow({
    ...bounds,
    minWidth: MIN_WIDTH,
    minHeight: 240,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    title: t('basket.title'),
    icon: windowIcon,
    backgroundColor: '#191c20',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true
    }
  })
  // Stays on top of full-screen windows too.
  mini.setAlwaysOnTop(true, 'floating')
  // macOS: full-screen apps live in their own Space; show the strip there as well.
  if (process.platform === 'darwin') mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  bindMiniShortcut(mini.webContents)

  // Clicks on the drag handle (-webkit-app-region: drag) go to Windows, not to the page, so a
  // double-click there is caught as a window message: WM_NCLBUTTONDBLCLK on the caption area.
  if (process.platform === 'win32') {
    const WM_NCLBUTTONDBLCLK = 0x00a3
    const HTCAPTION = 2
    mini.hookWindowMessage(WM_NCLBUTTONDBLCLK, (wParam) => {
      if (wParam.readUInt32LE(0) === HTCAPTION) setImmediate(() => closeMini())
    })
  }

  let saveTimer: NodeJS.Timeout | null = null
  const remember = (): void => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      if (mini && !mini.isDestroyed()) setMiniBounds(mini.getBounds())
    }, 400)
  }
  mini.on('moved', remember)
  mini.on('resized', remember)

  mini.on('closed', () => {
    if (saveTimer) clearTimeout(saveTimer)
    mini = null
    // Closed with the mini basket's own button: restore the main window.
    if (!closingFromMain && mainWin && !mainWin.isDestroyed()) {
      mainWin.restore()
      mainWin.show()
      mainWin.focus()
    }
    closingFromMain = false
  })

  if (process.env.ELECTRON_RENDERER_URL) mini.loadURL(`${process.env.ELECTRON_RENDERER_URL}#mini`)
  else mini.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'mini' })

  mini.once('ready-to-show', () => mini?.showInactive())
  main.minimize()
}

/** Closes the mini basket. With `fromMain`, the main window is already restored and left alone. */
let dragFrom: { pointerX: number; pointerY: number; x: number; y: number } | null = null

/**
 * Moving the mini basket from its header without a system drag region (macOS). There, a drag
 * region would swallow the double-click that returns to the full view, so the page moves the
 * window itself. Coordinates are screen coordinates of the pointer.
 */
export function miniDragStart(pointerX: number, pointerY: number): void {
  if (!mini || mini.isDestroyed()) return
  const [x, y] = mini.getPosition()
  dragFrom = { pointerX, pointerY, x, y }
}

export function miniDragMove(pointerX: number, pointerY: number): void {
  if (!mini || mini.isDestroyed() || !dragFrom) return
  mini.setPosition(Math.round(dragFrom.x + pointerX - dragFrom.pointerX), Math.round(dragFrom.y + pointerY - dragFrom.pointerY))
}

export function miniDragEnd(): void {
  if (dragFrom && mini && !mini.isDestroyed()) setMiniBounds(mini.getBounds())
  dragFrom = null
}

export function closeMini(fromMain = false): void {
  if (!mini || mini.isDestroyed()) return
  closingFromMain = fromMain
  setMiniBounds(mini.getBounds())
  mini.close()
}

/** Hooks into the main window: restoring it from the taskbar closes the mini basket. */
export function attachMain(main: BrowserWindow): void {
  mainWin = main
  main.on('restore', () => closeMini(true))
  main.on('closed', () => {
    if (mini && !mini.isDestroyed()) mini.destroy()
    mainWin = null
  })
}

/** Mini basket shortcut: Ctrl+M (⇧⌘M on macOS, where ⌘M minimizes the window). */
export function isMiniShortcut(input: Pick<Input, 'type' | 'key' | 'alt' | 'control' | 'meta' | 'shift'>, platform = process.platform): boolean {
  if (input.type !== 'keyDown' || input.alt || input.key.toLowerCase() !== 'm') return false
  return platform === 'darwin'
    ? input.meta && input.shift && !input.control
    : input.control && !input.shift && !input.meta
}

/** Binds the shortcut to a window: it opens the mini basket from the main window and closes it from the mini basket. */
export function bindMiniShortcut(contents: WebContents): void {
  contents.on('before-input-event', (event, input) => {
    if (!isMiniShortcut(input)) return
    event.preventDefault()
    if (isMiniOpen()) closeMini()
    else if (mainWin && !mainWin.isDestroyed()) openMini(mainWin)
  })
}
