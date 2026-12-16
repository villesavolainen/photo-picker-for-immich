// Photo basket: keeps track of the selected photos and downloads their original files to a folder.
// No Electron dependency, so the download logic can be tested with plain Node.

import { chmodSync, createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { rename, unlink } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { isValidId, type AssetDetails, type BasketItem, type ClearBasketResult, type RawMode } from '../shared/types.ts'
import type { ImmichClient } from './immich'
import { t } from '../shared/i18n.ts'
import { addExif, fileExtension, findEmbeddedJpegs, isRawFile, jpegLongEdge, jpgName } from './raw.ts'

const CONCURRENCY = 3

/** Maximum original file size in bytes: protects the disk against a hostile server. */
export const MAX_ORIGINAL_BYTES = 1024 * 1024 * 1024

/** Reserved Windows device names (CON, PRN, AUX, NUL, COM1–9, LPT1–9). */
const RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
/** Maximum file name length (on Windows the whole path may be at most 260 characters). */
const MAX_FILE_NAME = 180

/** Removes characters that Windows does not allow in file names. */
export function safeFileName(name: string): string {
  const strip = (s: string): string => s.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim()
  let cleaned = strip(name)
  const ext = extname(cleaned)
  // Reserved device names (e.g. CON.jpg) must not be used as a file name.
  if (RESERVED_NAMES.test(basename(cleaned, ext))) cleaned = `_${cleaned}`
  if (cleaned.length > MAX_FILE_NAME) {
    const keep = Math.max(1, MAX_FILE_NAME - ext.length)
    cleaned = strip(cleaned.slice(0, keep) + ext)
  }
  return cleaned || 'photo.jpg'
}

/** Returns a free path: "IMG_1.jpg", "IMG_1 (2).jpg", ... */
export function uniquePath(folder: string, name: string, taken: Set<string>): string {
  const ext = extname(name)
  const stem = basename(name, ext)
  let candidate = join(folder, name)
  for (let n = 2; existsSync(candidate) || taken.has(candidate.toLowerCase()); n++) {
    candidate = join(folder, `${stem} (${n})${ext}`)
  }
  return candidate
}

export interface BasketOptions {
  /** Folder where the basket state is stored (basket.json). */
  dataDir: string
  getFolder: () => string
  getClient: () => ImmichClient | null
  onChange: (items: BasketItem[]) => void
  /** What to do with camera RAW photos (default 'ask'). */
  getRawMode?: () => RawMode
}

const tooLarge = (): Error => new Error(t('err.fileTooLarge', { size: Math.round(MAX_ORIGINAL_BYTES / 1048576) }))

export class Basket {
  private items: BasketItem[] = []
  private active = 0
  private readonly opts: BasketOptions
  private readonly stateFile: string
  private saveTimer: NodeJS.Timeout | null = null
  private notifyTimer: NodeJS.Timeout | null = null
  private readonly controllers = new Map<string, AbortController>()

  constructor(opts: BasketOptions) {
    this.opts = opts
    this.stateFile = join(opts.dataDir, 'basket.json')
    this.load()
  }

  private load(): void {
    try {
      if (!existsSync(this.stateFile)) return
      const stored = JSON.parse(readFileSync(this.stateFile, 'utf8')) as BasketItem[]
      this.items = stored
        .filter((it) => it && isValidId(it.id))
        .map((it) => {
          // A stored path must be inside the basket folder, otherwise it is not trusted
          // for drag-out or for file deletion (clear).
          const pathOk = !it.path || this.isInsideFolder(it.path)
          // Re-queue interrupted downloads and files that are missing or tampered with.
          if (it.status === 'downloading' || (it.status === 'ready' && (!pathOk || !it.path || !existsSync(it.path)))) {
            return { ...it, status: 'queued', progress: 0, path: null }
          }
          if (!pathOk) return { ...it, path: null }
          return it
        })
    } catch {
      this.items = []
    }
  }

  /** Is the path inside the basket folder? */
  private isInsideFolder(p: string): boolean {
    const rel = relative(resolve(this.opts.getFolder()), resolve(p))
    return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
  }

  /** Writes the state to disk, readable only by the user. */
  private writeState(): void {
    mkdirSync(this.opts.dataDir, { recursive: true })
    writeFileSync(this.stateFile, JSON.stringify(this.items), { mode: 0o600 })
    chmodSync(this.stateFile, 0o600)
  }

  private persist(): void {
    if (this.saveTimer) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.writeState()
    }, 300)
  }

  /** Notifies the UI of changes; progress updates are batched. */
  private changed(immediate = false): void {
    this.persist()
    if (immediate) {
      if (this.notifyTimer) clearTimeout(this.notifyTimer)
      this.notifyTimer = null
      this.opts.onChange(this.list())
      return
    }
    if (this.notifyTimer) return
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null
      this.opts.onChange(this.list())
    }, 150)
  }

  list(): BasketItem[] {
    return this.items.map((i) => ({ ...i }))
  }

  /** Saves the state immediately (when the app is closing). */
  flush(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = null
    this.writeState()
  }

  add(ids: string[]): number {
    const existing = new Set(this.items.map((i) => i.id))
    let added = 0
    const now = Date.now()
    for (const id of ids) {
      if (existing.has(id)) continue
      existing.add(id)
      this.items.push({
        id,
        addedAt: now + added,
        status: 'queued',
        progress: 0,
        fileName: null,
        path: null,
        error: null,
        draggedAt: null,
        takenAt: null
      })
      added++
    }
    if (added) {
      this.changed(true)
      this.pump()
      void this.fillDates()
    }
    return added
  }

  private fillingDates = false

  /**
   * Fetches the date taken for photos that don't have it yet (newly added ones and baskets saved
   * by older versions), so the basket can be sorted by date before everything has downloaded.
   */
  async fillDates(): Promise<void> {
    if (this.fillingDates) return
    this.fillingDates = true
    try {
      for (;;) {
        const client = this.opts.getClient()
        const next = this.items.find((i) => i.takenAt === undefined || (i.takenAt === null && i.status !== 'error'))
        if (!client || !next) return
        try {
          const d = await client.assetDetails(next.id)
          next.takenAt = d.localDateTime ?? d.fileCreatedAt ?? ''
        } catch {
          // Not retried this time; an empty value sorts last.
          next.takenAt = ''
        }
        this.changed()
      }
    } finally {
      this.fillingDates = false
    }
  }

  /** Removes photos from the basket. Downloaded files are not deleted. */
  remove(ids: string[]): void {
    const drop = new Set(ids)
    for (const id of drop) this.controllers.get(id)?.abort()
    this.items = this.items.filter((i) => !drop.has(i.id))
    this.changed(true)
  }

  retry(ids: string[]): void {
    const set = new Set(ids)
    for (const it of this.items) {
      if (set.has(it.id) && it.status === 'error') Object.assign(it, { status: 'queued', progress: 0, error: null })
    }
    this.changed(true)
    this.pump()
  }

  async clear(deleteFiles: boolean): Promise<ClearBasketResult> {
    for (const c of this.controllers.values()) c.abort()
    let deletedFiles = 0
    if (deleteFiles) {
      for (const it of this.items) {
        if (it.path && existsSync(it.path)) {
          await unlink(it.path).then(
            () => deletedFiles++,
            () => undefined
          )
        }
      }
    }
    const removedItems = this.items.length
    this.items = []
    this.changed(true)
    return { removedItems, deletedFiles }
  }

  /**
   * Paths of the ready photos among the given ids, in the given order. The UI passes the ids in
   * the order the basket is displayed, so the target app receives them in that order.
   */
  readyPaths(ids: string[]): { ids: string[]; paths: string[]; skipped: number } {
    const byId = new Map(this.items.map((i) => [i.id, i]))
    const readyIds: string[] = []
    const paths: string[] = []
    let skipped = 0
    for (const id of new Set(ids)) {
      const it = byId.get(id)
      if (!it) continue
      if (it.status === 'ready' && it.path && existsSync(it.path)) {
        readyIds.push(it.id)
        paths.push(it.path)
      } else skipped++
    }
    return { ids: readyIds, paths, skipped }
  }

  /** Marks photos as dragged, so the user can see which ones are already in the other app. */
  markDragged(ids: string[]): void {
    const set = new Set(ids)
    const now = Date.now()
    for (const it of this.items) if (set.has(it.id)) it.draggedAt = now
    this.changed(true)
  }

  /** Clears the dragged marks (from all photos or the given ones). */
  resetDragged(ids?: string[]): void {
    const set = ids ? new Set(ids) : null
    for (const it of this.items) if (!set || set.has(it.id)) it.draggedAt = null
    this.changed(true)
  }

  private rawMode(): RawMode {
    return this.opts.getRawMode?.() ?? 'ask'
  }

  /**
   * Decides what to do with RAW photos that are waiting for a choice: convert them to JPG or keep
   * the RAW file. Without ids, applies to every waiting photo.
   */
  chooseRaw(convert: boolean, ids?: string[]): void {
    const set = ids ? new Set(ids) : null
    for (const it of this.items) {
      if (it.status === 'choice' && (!set || set.has(it.id))) Object.assign(it, { status: 'queued', convert, progress: 0 })
    }
    this.changed(true)
    this.pump()
  }

  /** Starts queued downloads, at most CONCURRENCY at a time. */
  pump(): void {
    if (!this.opts.getClient()) return
    // The RAW setting may have changed from "ask": apply it to the photos waiting for a choice.
    const mode = this.rawMode()
    if (mode !== 'ask' && this.items.some((i) => i.status === 'choice')) {
      for (const it of this.items) if (it.status === 'choice') Object.assign(it, { status: 'queued', convert: mode === 'yes' })
      this.changed(true)
    }
    while (this.active < CONCURRENCY) {
      const next = this.items.find((i) => i.status === 'queued')
      if (!next) return
      next.status = 'downloading'
      next.progress = 0
      this.active++
      this.download(next)
        .catch((e: Error) => {
          if (e.name === 'AbortError') return
          next.status = 'error'
          next.error = e.message
        })
        .finally(() => {
          this.active--
          this.controllers.delete(next.id)
          this.changed(true)
          this.pump()
        })
    }
  }

  private async download(item: BasketItem): Promise<void> {
    const client = this.opts.getClient()
    if (!client) throw new Error(t('err.noConnection'))
    const controller = new AbortController()
    this.controllers.set(item.id, controller)

    const folder = this.opts.getFolder()
    mkdirSync(folder, { recursive: true })

    const details = await client.assetDetails(item.id)
    if (!item.takenAt) item.takenAt = details.localDateTime ?? details.fileCreatedAt ?? ''

    // Camera RAW files: convert to JPG, keep, or ask the user first.
    const isRaw = isRawFile(details.originalFileName, details.mimeType)
    item.raw = isRaw ? fileExtension(details.originalFileName) || 'RAW' : null
    if (isRaw && item.convert === undefined) {
      const mode = this.rawMode()
      if (mode === 'ask') {
        item.status = 'choice'
        item.fileName = details.originalFileName
        item.path = null
        return
      }
      item.convert = mode === 'yes'
    }
    const convert = isRaw && item.convert === true

    const taken = new Set(
      this.items.filter((i) => i !== item && i.path).map((i) => (i.path as string).toLowerCase())
    )
    const name = convert ? jpgName(details.originalFileName) : details.originalFileName
    const target = uniquePath(folder, safeFileName(name), taken)
    item.fileName = basename(target)
    item.path = target
    item.converted = false
    this.changed()

    const part = `${target}.part`
    try {
      if (convert) {
        writeFileSync(part, await this.convertRaw(item, details, controller.signal), { mode: 0o600 })
      } else {
        const res = await client.raw(`/assets/${encodeURIComponent(item.id)}/original`, undefined, controller.signal)
        const [body, progress] = this.limited(res, item)
        await pipeline(body, progress, createWriteStream(part, { mode: 0o600 }), { signal: controller.signal })
      }
      // Downloaded photos are private: only the user may read them (mode alone does not fix an existing .part).
      chmodSync(part, 0o600)
      await rename(part, target)
    } catch (e) {
      await unlink(part).catch(() => undefined)
      item.path = null
      throw e
    }
    // The photo may have been removed from the basket during the download.
    if (!this.items.includes(item)) return
    item.status = 'ready'
    item.progress = 1
    item.error = null
    item.converted = convert
  }

  /**
   * Response body as a stream that reports progress and stops at MAX_ORIGINAL_BYTES, so a
   * misbehaving server cannot fill the disk or the memory.
   */
  private limited(res: Response, item: BasketItem): [Readable, Transform] {
    if (!res.body) throw new Error(t('err.emptyResponse'))
    const total = Number(res.headers.get('content-length') ?? 0)
    if (total > MAX_ORIGINAL_BYTES) throw tooLarge()
    let received = 0
    const progress = new Transform({
      transform: (chunk: Buffer, _enc, cb) => {
        received += chunk.length
        if (received > MAX_ORIGINAL_BYTES) {
          cb(tooLarge())
          return
        }
        if (total) {
          item.progress = Math.min(1, received / total)
          this.changed()
        }
        cb(null, chunk)
      }
    })
    return [Readable.fromWeb(res.body as never), progress]
  }

  /** Reads a whole response into memory, with the same progress and size limit. */
  private async readAll(res: Response, item: BasketItem, signal: AbortSignal): Promise<Buffer> {
    const chunks: Buffer[] = []
    const [body, progress] = this.limited(res, item)
    await pipeline(
      body,
      progress,
      async (source: AsyncIterable<Buffer>) => {
        for await (const c of source) chunks.push(c)
      },
      { signal }
    )
    return Buffer.concat(chunks)
  }

  /**
   * Makes a JPG of a RAW photo (see raw.ts): Immich's full-size JPEG when it really is full size,
   * otherwise the largest JPEG embedded in the RAW file, whichever is larger.
   */
  private async convertRaw(item: BasketItem, details: AssetDetails, signal: AbortSignal): Promise<Buffer> {
    const client = this.opts.getClient()
    if (!client) throw new Error(t('err.noConnection'))
    const id = encodeURIComponent(item.id)
    const fullEdge = Math.max(details.width ?? 0, details.height ?? 0)

    let best: Buffer | null = null
    let fromImmich = false
    try {
      // Without generated full-size images, Immich answers with its smaller preview instead.
      const res = await client.raw(`/assets/${id}/thumbnail`, { size: 'fullsize' }, signal)
      if ((res.headers.get('content-type') ?? '').includes('jpeg')) {
        const buf = await this.readAll(res, item, signal)
        if (jpegLongEdge(buf) > 0) {
          best = buf
          fromImmich = true
        }
      } else {
        await res.body?.cancel()
      }
    } catch (e) {
      if (signal.aborted) throw e
      /* no usable image from the server: use the embedded JPEG */
    }

    const immichEdge = best ? jpegLongEdge(best) : 0
    if (!fullEdge || immichEdge < fullEdge * 0.9) {
      const res = await client.raw(`/assets/${id}/original`, undefined, signal)
      const raw = await this.readAll(res, item, signal)
      const embedded = findEmbeddedJpegs(raw)[0]
      if (embedded && Math.max(embedded.width, embedded.height) > immichEdge) {
        best = Buffer.from(raw.subarray(embedded.start, embedded.end))
        fromImmich = false
      }
    }
    if (!best) throw new Error(t('err.rawNoJpeg'))
    // Immich's image is already rotated; an embedded JPEG gets the RAW file's orientation.
    return addExif(best, { orientation: fromImmich ? null : details.orientation, dateTaken: details.localDateTime ?? null })
  }
}
