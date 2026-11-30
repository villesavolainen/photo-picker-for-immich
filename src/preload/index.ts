import { contextBridge, ipcRenderer } from 'electron'
import type { ImmichApi } from './api'

const api: ImmichApi = {
  appInfo: () => ipcRenderer.sendSync('app:info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (u) => ipcRenderer.invoke('settings:update', u),
  chooseFolder: () => ipcRenderer.invoke('settings:chooseFolder'),
  testConnection: (url, key) => ipcRenderer.invoke('connection:test', url, key),
  connectionInfo: () => ipcRenderer.invoke('connection:info'),

  timeBuckets: (f) => ipcRenderer.invoke('timeline:buckets', f),
  timeBucket: (b, f) => ipcRenderer.invoke('timeline:bucket', b, f),
  allTimelineIds: (f) => ipcRenderer.invoke('timeline:all', f),
  albums: () => ipcRenderer.invoke('albums:list'),
  people: () => ipcRenderer.invoke('people:list'),
  cities: () => ipcRenderer.invoke('places:cities'),
  cityAssets: (c) => ipcRenderer.invoke('places:cityAssets', c),
  assetDetails: (id) => ipcRenderer.invoke('asset:details', id),

  basketList: () => ipcRenderer.invoke('basket:list'),
  basketAdd: (ids) => ipcRenderer.invoke('basket:add', ids),
  basketRemove: (ids) => ipcRenderer.invoke('basket:remove', ids),
  basketRetry: (ids) => ipcRenderer.invoke('basket:retry', ids),
  basketClear: () => ipcRenderer.invoke('basket:clear'),
  basketOpenFolder: () => ipcRenderer.invoke('basket:openFolder'),
  startDrag: (ids) => ipcRenderer.sendSync('basket:drag', ids),
  basketResetDragged: (ids) => ipcRenderer.invoke('basket:resetDragged', ids),
  basketChooseRaw: (convert, remember) => ipcRenderer.invoke('basket:chooseRaw', convert, remember),
  onBasketChanged: (cb) => {
    const listener = (_e: unknown, items: Parameters<typeof cb>[0]): void => cb(items)
    ipcRenderer.on('basket:changed', listener)
    return () => ipcRenderer.removeListener('basket:changed', listener)
  },

  openMini: () => ipcRenderer.invoke('mini:open'),
  closeMini: () => ipcRenderer.invoke('mini:close'),
  miniDrag: (phase, x, y) => ipcRenderer.send(`mini:drag${phase === 'start' ? 'Start' : phase === 'move' ? 'Move' : 'End'}`, x, y),

  releaseNotes: () => ipcRenderer.invoke('notes:get'),
  markNotesSeen: () => ipcRenderer.invoke('notes:seen'),

  getUpdateState: () => ipcRenderer.invoke('update:get'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateChanged: (cb) => {
    const listener = (_e: unknown, state: Parameters<typeof cb>[0]): void => cb(state)
    ipcRenderer.on('update:changed', listener)
    return () => ipcRenderer.removeListener('update:changed', listener)
  }
}

contextBridge.exposeInMainWorld('api', api)
