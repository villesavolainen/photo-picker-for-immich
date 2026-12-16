// Settings are stored as JSON in the per-user app data folder.
// The API key is encrypted with the operating system's own encryption (Electron safeStorage).

import { app, safeStorage } from 'electron'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { t, type LangPref } from '../shared/i18n'
import type { RawMode, Settings, SettingsUpdate } from '../shared/types'
import { isInsecureHttpUrl, normalizeServerUrl } from './immich'

interface StoredSettings {
  serverUrl: string
  apiKeyEnc: string | null
  /** true if the key is stored unencrypted (encryption was not available). */
  apiKeyPlain: boolean
  folder: string
  cacheMb: number
  thumbSize: number
  /** Last position and size of the mini basket. */
  miniBounds: Bounds | null
  language: LangPref
  /** Whether to check for updates automatically once a day. */
  autoUpdate: boolean
  /** Time of the last update check (ms), or null. */
  lastUpdateCheck: number | null
  /** Camera RAW photos: 'ask', 'yes' (convert to JPG) or 'no' (keep RAW). */
  rawMode: RawMode
  /** App version whose release notes the user has seen or dismissed; null before the first run. */
  notesSeenVersion: string | null
}

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

const file = (): string => join(app.getPath('userData'), 'settings.json')

function defaults(): StoredSettings {
  return {
    serverUrl: '',
    apiKeyEnc: null,
    apiKeyPlain: false,
    folder: join(app.getPath('pictures'), 'Photo Picker'),
    cacheMb: 2048,
    thumbSize: 180,
    miniBounds: null,
    language: 'auto',
    autoUpdate: true,
    lastUpdateCheck: null,
    rawMode: 'ask',
    notesSeenVersion: null
  }
}

const RAW_MODES: RawMode[] = ['ask', 'yes', 'no']

let current: StoredSettings | null = null

function load(): StoredSettings {
  if (current) return current
  let loaded = defaults()
  try {
    if (existsSync(file())) loaded = { ...loaded, ...JSON.parse(readFileSync(file(), 'utf8')) }
  } catch {
    /* corrupt file: use the defaults */
  }
  current = loaded
  return loaded
}

function save(): void {
  mkdirSync(app.getPath('userData'), { recursive: true })
  const target = file()
  // The settings file contains the API key: only the user may read it. chmod also fixes
  // the permissions of an existing file, because writeFileSync's mode only applies to new files.
  writeFileSync(target, JSON.stringify(load(), null, 2), { mode: 0o600 })
  chmodSync(target, 0o600)
}

export function getSettings(): Settings {
  const s = load()
  return {
    serverUrl: s.serverUrl,
    hasApiKey: Boolean(s.apiKeyEnc),
    apiKeyPlain: Boolean(s.apiKeyEnc) && s.apiKeyPlain,
    folder: s.folder,
    cacheMb: s.cacheMb,
    thumbSize: s.thumbSize,
    language: s.language,
    autoUpdate: s.autoUpdate,
    rawMode: RAW_MODES.includes(s.rawMode) ? s.rawMode : 'ask'
  }
}

export function getApiKey(): string | null {
  const s = load()
  if (!s.apiKeyEnc) return null
  if (s.apiKeyPlain) return Buffer.from(s.apiKeyEnc, 'base64').toString('utf8')
  try {
    return safeStorage.decryptString(Buffer.from(s.apiKeyEnc, 'base64'))
  } catch {
    return null
  }
}

export function getMiniBounds(): Bounds | null {
  return load().miniBounds
}

export function setMiniBounds(bounds: Bounds): void {
  load().miniBounds = bounds
  save()
}

export function getLastUpdateCheck(): number | null {
  return load().lastUpdateCheck
}

export function setLastUpdateCheck(time: number): void {
  load().lastUpdateCheck = time
  save()
}

export function getNotesSeen(): string | null {
  const v = load().notesSeenVersion
  return typeof v === 'string' ? v : null
}

export function setNotesSeen(version: string): void {
  load().notesSeenVersion = version
  save()
}

export function updateSettings(update: SettingsUpdate): Settings {
  const s = load()
  if (update.serverUrl !== undefined) {
    // The API key must not go over an unencrypted connection.
    if (isInsecureHttpUrl(update.serverUrl)) throw new Error(t('err.insecureHttp'))
    s.serverUrl = normalizeServerUrl(update.serverUrl)
  }
  if (update.apiKey !== undefined) {
    const key = update.apiKey.trim()
    if (!key) {
      s.apiKeyEnc = null
      s.apiKeyPlain = false
    } else if (safeStorage.isEncryptionAvailable()) {
      s.apiKeyEnc = safeStorage.encryptString(key).toString('base64')
      s.apiKeyPlain = false
    } else {
      s.apiKeyEnc = Buffer.from(key, 'utf8').toString('base64')
      s.apiKeyPlain = true
    }
  }
  if (update.folder !== undefined && update.folder.trim()) {
    const folder = update.folder.trim()
    // Photos are downloaded into this folder, so only an absolute path is accepted.
    if (!isAbsolute(folder)) throw new Error(t('err.invalidFolder'))
    s.folder = folder
  }
  if (update.cacheMb !== undefined) s.cacheMb = Math.max(100, Math.round(update.cacheMb))
  if (update.thumbSize !== undefined) s.thumbSize = Math.min(400, Math.max(100, Math.round(update.thumbSize)))
  if (update.language !== undefined && ['auto', 'fi', 'en'].includes(update.language)) s.language = update.language
  if (update.autoUpdate !== undefined) s.autoUpdate = Boolean(update.autoUpdate)
  if (update.rawMode !== undefined && RAW_MODES.includes(update.rawMode)) s.rawMode = update.rawMode
  save()
  return getSettings()
}
