// Runs Photo Picker for the demo recording, with a local control endpoint on :9999.
const { app, BrowserWindow } = require('electron')
const fs = require('fs'), path = require('path'), http = require('http')
const WORK = path.join(__dirname, 'work')
const UD = path.join(WORK, 'ud')
fs.rmSync(UD, { recursive: true, force: true }); fs.mkdirSync(UD, { recursive: true })
const FILES = path.join(WORK, 'basket-files')
fs.rmSync(FILES, { recursive: true, force: true })
fs.writeFileSync(path.join(UD, 'settings.json'), JSON.stringify({
  serverUrl: 'http://127.0.0.1:2283', apiKeyEnc: Buffer.from('test-key').toString('base64'), apiKeyPlain: true,
  folder: FILES, cacheMb: 200, thumbSize: 180, language: 'en', rawMode: 'yes', autoUpdate: false, notesSeenVersion: '1.0.7' }))
app.setPath('userData', UD)
// There is no window manager under Xvfb: show minimizing as hiding, like Windows does.
const origMin = BrowserWindow.prototype.minimize
BrowserWindow.prototype.minimize = function () { this.hide(); this.emit('minimize') }
const origRestore = BrowserWindow.prototype.restore
BrowserWindow.prototype.restore = function () { this.show() }
BrowserWindow.prototype.isMinimized = function () { return !this.isVisible() }
app.getVersion = () => '1.0.7'
require(path.join(process.env.APP, 'out/main/index.js'))
const wins = () => {
  const all = BrowserWindow.getAllWindows()
  const mini = all.find((w) => w.webContents.getURL().includes('#mini'))
  const main = all.find((w) => w !== mini)
  return { main, mini }
}
app.whenReady().then(() => {
  setTimeout(() => { const { main } = wins(); main.setBounds({ x: 0, y: 0, width: 1600, height: 900 }) }, 1500)
  // No window manager: keep the mini basket on top, as "always on top" does on Windows.
  setInterval(() => { const { mini } = wins(); if (mini && mini.isVisible()) mini.moveTop() }, 150)
  http.createServer((req, res) => {
    // Web pages cannot send this header here, so only ctl.py can control the app.
    if (req.headers['x-demo'] !== '1') return res.writeHead(403).end()
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', async () => {
      try {
        const { win, code, op } = JSON.parse(body || '{}')
        const w = wins()[win || 'main']
        let out = null
        if (op === 'bounds') out = w ? { ...w.getContentBounds(), visible: w.isVisible() } : null
        else if (op === 'raise') { w.moveTop(); out = true }
        else out = await w.webContents.executeJavaScript(code)
        res.end(JSON.stringify({ ok: true, out }))
      } catch (e) { res.end(JSON.stringify({ ok: false, err: String(e) })) }
    })
  }).listen(9999, '127.0.0.1')
})
