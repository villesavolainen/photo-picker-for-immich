import appIconPng from '../../resources/icon.png?asset'
import appIconIco from '../../resources/icon.ico?asset'

/**
 * Window icon (taskbar, Alt+Tab, title bar). On Windows the multi-size .ico lets the system pick
 * the 16-32 px images drawn from the simplified mark instead of scaling down the 1024 px PNG.
 * Both files are listed under `files` in electron-builder.yml.
 */
export const windowIcon = process.platform === 'win32' ? appIconIco : appIconPng
