// Types shared by the main process, the preload script and the UI.

import type { Lang, LangPref } from './i18n'

/**
 * An Immich id (usually a UUID). The same pattern also validates IPC input and
 * immich:// URL paths, so none of them can end up in a file path.
 */
export const ID_PATTERN = /^[0-9a-fA-F-]{8,64}$/

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && ID_PATTERN.test(id)
}

/** One photo, normalised for the gallery views. */
export interface Asset {
  id: string
  /** Local day as YYYY-MM-DD (in the time zone where the photo was taken). */
  day: string
  /** Width / height, if known. */
  ratio: number
  city?: string | null
}

/** A timeline month: Immich's "time bucket". */
export interface TimeBucket {
  /** The identifier as Immich returns it, e.g. "2024-05-01". */
  timeBucket: string
  count: number
}

/** Filter for timeline-based views (timeline, album, person). */
export interface TimelineFilter {
  albumId?: string
  personId?: string
}

export interface Album {
  id: string
  albumName: string
  assetCount: number
  albumThumbnailAssetId: string | null
  shared: boolean
  startDate?: string | null
  endDate?: string | null
}

export interface Person {
  id: string
  name: string
}

export interface City {
  city: string
  country?: string | null
  /** A sample photo from the city. */
  assetId: string
}

export interface AssetDetails {
  id: string
  originalFileName: string
  fileCreatedAt: string
  localDateTime?: string
  city?: string | null
  country?: string | null
  width?: number | null
  height?: number | null
}

export interface ConnectionInfo {
  serverVersion: string
  userName: string | null
  userEmail: string | null
  /** Warning if the server version is newer or older than the tested one. */
  versionWarning: string | null
}

export type BasketStatus = 'queued' | 'downloading' | 'ready' | 'error'

export interface BasketItem {
  id: string
  addedAt: number
  status: BasketStatus
  /** 0–1 while downloading. */
  progress: number
  fileName: string | null
  path: string | null
  error: string | null
  /** When the photo was last dragged from the basket into another app, or null. */
  draggedAt?: number | null
  /** Date taken from Immich (local time in ISO format), or null if not known yet. */
  takenAt?: string | null
}

/** State of the app update. */
export type UpdateState =
  | { status: 'unsupported' }
  | { status: 'idle'; lastCheck: number | null }
  | { status: 'checking'; manual: boolean }
  | { status: 'none'; lastCheck: number; manual: boolean }
  | { status: 'available'; version: string; notesUrl: string }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string; during: 'check' | 'download'; manual: boolean }

/** Basket order: date added or date taken, ascending or descending. */
export type BasketSort = 'added-asc' | 'added-desc' | 'taken-asc' | 'taken-desc'

/** Sorts the basket. Photos whose date taken is not known yet come last. */
export function sortBasket(items: BasketItem[], mode: BasketSort): BasketItem[] {
  const dir = mode.endsWith('desc') ? -1 : 1
  const byAdded = (a: BasketItem, b: BasketItem): number => (a.addedAt - b.addedAt) * dir
  if (mode.startsWith('added')) return [...items].sort(byAdded)
  return [...items].sort((a, b) => {
    if (!a.takenAt || !b.takenAt) {
      if (a.takenAt) return -1
      if (b.takenAt) return 1
      return a.addedAt - b.addedAt
    }
    return a.takenAt === b.takenAt ? a.addedAt - b.addedAt : a.takenAt < b.takenAt ? -dir : dir
  })
}

export interface Settings {
  serverUrl: string
  hasApiKey: boolean
  /** true if the key is stored unencrypted (system encryption was unavailable). */
  apiKeyPlain: boolean
  folder: string
  cacheMb: number
  thumbSize: number
  /** 'auto' = system language (Finnish, otherwise English). */
  language: LangPref
  /** Whether to check for updates automatically once a day. */
  autoUpdate: boolean
}

export interface SettingsUpdate {
  serverUrl?: string
  apiKey?: string
  folder?: string
  cacheMb?: number
  thumbSize?: number
  language?: LangPref
  autoUpdate?: boolean
}

/** Information the UI needs before the first render. */
/** One section of CHANGELOG.md. */
export interface Release {
  /** null for unreleased changes (shown only in development). */
  version: string | null
  date: string | null
  /** Markdown: "### " headings, "- " list items, paragraphs, **bold** and `code`. */
  notes: string
}

export interface ReleaseNotes {
  /** The running app version. */
  version: string
  /** true after an update until the notes are opened or the reminder is dismissed. */
  unseen: boolean
  releases: Release[]
}

export interface AppInfo {
  lang: Lang
  platform: string
  version: string
}

/** Result of the connection check. The status tells whether to ask for a new API key (401). */
export type ConnectionResult = { ok: true; info: ConnectionInfo } | { ok: false; status: number; message: string }

export interface DragResult {
  dragged: number
  skipped: number
}

export interface ClearBasketResult {
  removedItems: number
  deletedFiles: number
}
