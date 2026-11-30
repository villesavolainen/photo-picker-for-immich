// Stand-in photobook editor for the demo video: accepts photos dropped from other apps.
const { app, BrowserWindow } = require('electron')
const path = require('path')
app.setPath('userData', path.join(__dirname, '..', 'work', 'target-ud'))
app.whenReady().then(() => {
  const w = new BrowserWindow({ x: 0, y: 0, width: 1600, height: 900, frame: false, backgroundColor: '#e9e4dc',
    webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false } })
  w.loadFile(path.join(__dirname, 'index.html'))
})
