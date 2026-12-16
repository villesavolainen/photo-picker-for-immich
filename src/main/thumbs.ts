// Thumbnails and previews are served to the UI through a custom immich:// protocol.
// This keeps the API key in the main process and lets thumbnails be cached on disk.
//
//   immich://thumb/<assetId>     small thumbnail, cached
//   immich://preview/<assetId>   large preview, not cached
//   immich://person/<personId>   person's face thumbnail, cached

import { app, protocol } from 'electron'
import { existsSync, mkdirSync } from 'node:fs'
import { chmod, readFile, readdir, stat, unlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isValidId } from '../shared/types'
import type { ImmichClient } from './immich'

export const SCHEME = 'immich'

/** Maximum thumbnail/image size in bytes: protects disk and memory against a hostile server. */
export const MAX_THUMB_BYTES = 20 * 1024 * 1024

/** Must be called before the app is ready. */
export function registerSchemePrivileges(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
  ])
}

const cacheDir = (): string => join(app.getPath('userData'), 'thumbcache')

function contentType(buf: Buffer): string {
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  if (buf.length > 4 && buf[0] === 0x89 && buf[1] === 0x50) return 'image/png'
  return 'image/jpeg'
}

let writesSincePrune = 0

/** Deletes the oldest files until the cache is at 80% of the limit. */
export async function pruneCache(maxMb: number): Promise<void> {
  const dir = cacheDir()
  if (!existsSync(dir)) return
  const names = await readdir(dir)
  const files = await Promise.all(
    names.map(async (n) => {
      const p = join(dir, n)
      const s = await stat(p).catch(() => null)
      return s ? { p, size: s.size, t: s.mtimeMs } : null
    })
  )
  const list = files.filter((f): f is { p: string; size: number; t: number } => f !== null)
  let total = list.reduce((a, f) => a + f.size, 0)
  const limit = maxMb * 1024 * 1024
  if (total <= limit) return
  list.sort((a, b) => a.t - b.t)
  for (const f of list) {
    if (total <= limit * 0.8) break
    await unlink(f.p).catch(() => undefined)
    total -= f.size
  }
}

/** Path to a cached thumbnail on disk, if any (used as the drag icon). */
export function cachedThumbPath(assetId: string): string | null {
  const p = join(cacheDir(), `thumb-${assetId}`)
  return existsSync(p) ? p : null
}

export function registerProtocol(getClient: () => ImmichClient | null, getCacheMb: () => number): void {
  mkdirSync(cacheDir(), { recursive: true })
  protocol.handle(SCHEME, async (request) => {
    let url: URL
    let id: string
    try {
      url = new URL(request.url)
      id = decodeURIComponent(url.pathname.replace(/^\//, ''))
    } catch {
      return new Response('bad id', { status: 400 })
    }
    // The id also ends up in the cache file name, so it is validated strictly.
    if (!isValidId(id)) return new Response('bad id', { status: 400 })
    const kind = url.hostname

    const cacheable = kind === 'thumb' || kind === 'person'
    const cacheFile = join(cacheDir(), `${kind}-${id}`)
    if (cacheable && existsSync(cacheFile)) {
      const buf = await readFile(cacheFile)
      const now = new Date()
      utimes(cacheFile, now, now).catch(() => undefined)
      return new Response(new Uint8Array(buf), { headers: { 'Content-Type': contentType(buf), 'Cache-Control': 'max-age=86400' } })
    }

    const client = getClient()
    if (!client) return new Response('not connected', { status: 503 })
    const target: [string, Record<string, string>] | null =
      kind === 'thumb'
        ? [`/assets/${id}/thumbnail`, { size: 'thumbnail' }]
        : kind === 'preview'
          ? [`/assets/${id}/thumbnail`, { size: 'preview' }]
          : kind === 'person'
            ? [`/people/${id}/thumbnail`, {}]
            : null
    if (!target) return new Response('unknown', { status: 404 })

    try {
      const res = await client.raw(target[0], target[1])
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length > MAX_THUMB_BYTES) return new Response('too large', { status: 413 })
      if (cacheable) {
        // Thumbnails are private: only the user may read the cache. chmod also fixes existing files.
        await writeFile(cacheFile, buf, { mode: 0o600 }).catch(() => undefined)
        await chmod(cacheFile, 0o600).catch(() => undefined)
        if (++writesSincePrune > 500) {
          writesSincePrune = 0
          pruneCache(getCacheMb()).catch(() => undefined)
        }
      }
      return new Response(new Uint8Array(buf), { headers: { 'Content-Type': contentType(buf) } })
    } catch (e) {
      return new Response(String((e as Error).message), { status: 502 })
    }
  })
}
