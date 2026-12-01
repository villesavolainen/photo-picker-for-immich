// A small fake Immich server for the tests and for trying out the UI.
// Run it by hand: node --experimental-strip-types test/mock-server.ts  (port 2283, API key "test-key")
// With MOCK_PHOTOS=<folder of .jpg files>, ordinary photos use those images instead of the
// striped placeholders (used for the demo video, see docs/demo/).

import { readdirSync, readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

export const API_KEY = 'test-key'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
/** A single-colour PNG with light diagonal stripes, so the photos are easy to tell apart. */
export function png(w: number, h: number, rgb: [number, number, number]): Buffer {
  const rows: Buffer[] = []
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3)
    for (let x = 0; x < w; x++) {
      const stripe = Math.abs(((x + y) % 40) - 20) < 3
      row[1 + x * 3] = stripe ? 240 : rgb[0]
      row[2 + x * 3] = stripe ? 240 : rgb[1]
      row[3 + x * 3] = stripe ? 240 : rgb[2]
    }
    rows.push(row)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/**
 * A structurally valid JPEG of the given size (markers and segment lengths are right; the image
 * data is filler). Enough for finding and measuring JPEGs, not for decoding.
 */
export function fakeJpeg(width: number, height: number, sof = 0xc0, dataBytes = 2000): Buffer {
  const seg = (marker: number, body: Buffer): Buffer => {
    const head = Buffer.alloc(4)
    head.writeUInt16BE(0xff00 | marker, 0)
    head.writeUInt16BE(body.length + 2, 2)
    return Buffer.concat([head, body])
  }
  const sofBody = Buffer.alloc(15)
  sofBody[0] = 8
  sofBody.writeUInt16BE(height, 1)
  sofBody.writeUInt16BE(width, 3)
  sofBody[5] = 3
  // Entropy data with stuffed FF 00 bytes and a restart marker, as in real files.
  const data = Buffer.alloc(dataBytes, 0x5a)
  for (let i = 100; i + 1 < dataBytes; i += 300) {
    data[i] = 0xff
    data[i + 1] = i % 600 === 100 ? 0x00 : 0xd3
  }
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
    seg(0xdb, Buffer.alloc(65, 1)),
    seg(sof, sofBody),
    seg(0xc4, Buffer.alloc(28, 1)),
    seg(0xda, Buffer.from([3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0])),
    data,
    Buffer.from([0xff, 0xd9])
  ])
}

/**
 * A fake NEF: TIFF header, a small thumbnail JPEG, lossless "sensor data" and a full-size
 * 3000×2000 preview JPEG, like real RAW files.
 */
export function fakeNef(): Buffer {
  const tiff = Buffer.from('II*\0\x08\0\0\0', 'latin1')
  return Buffer.concat([
    tiff,
    Buffer.alloc(500, 0),
    fakeJpeg(160, 120),
    Buffer.alloc(300, 7),
    fakeJpeg(3008, 2000, 0xc3, 20000),
    Buffer.from([0xff, 0xd8, 0xff, 0x12, 0x34]),
    fakeJpeg(3000, 2000, 0xc0, 8000),
    Buffer.alloc(200, 0)
  ])
}

let photoCache: Buffer[] | null = null

/** The images from MOCK_PHOTOS, if set. */
function demoPhotos(): Buffer[] {
  if (!photoCache) {
    const dir = process.env.MOCK_PHOTOS
    photoCache = dir
      ? readdirSync(dir)
          .filter((f) => /\.jpe?g$/i.test(f))
          .sort()
          .map((f) => readFileSync(join(dir, f)))
      : []
  }
  return photoCache
}

export interface MockAsset {
  id: string
  fileCreatedAt: string
  offset: number
  city: string | null
  country: string | null
  name: string
  isImage: boolean
  albums: string[]
  people: string[]
  color: [number, number, number]
  /**
   * Camera RAW photo: 'preview' = Immich has no full-size image (fullsize falls back to the
   * 1440 px preview), 'fullsize' = Immich serves a full-size JPEG.
   */
  raw?: 'preview' | 'fullsize'
  orientation?: string
}

const id = (prefix: number, n: number): string => `0000000${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`

export const ALBUM_ID = id(1, 1)
/** An album another user (Aino) has shared with the signed-in user. */
export const SHARED_ALBUM_ID = id(1, 2)
export const USER_ID = id(7, 1)
const OTHER_USER = { id: id(7, 2), name: 'Aino Virtanen', email: 'aino@example.com' }
export const PERSON_ID = id(2, 1)

function makeAssets(): MockAsset[] {
  const out: MockAsset[] = []
  const palette: [number, number, number][] = [
    [176, 98, 70],
    [74, 120, 150],
    [96, 140, 90],
    [150, 120, 70],
    [120, 90, 140],
    [70, 130, 130]
  ]
  let n = 1
  // Three months with a few days each, newest first.
  for (const month of ['2026-10', '2026-08', '2025-12']) {
    for (const day of [24, 12, 3]) {
      for (let k = 0; k < 7; k++) {
        const isVideo = k === 6 && day === 12
        out.push({
          id: id(9, n),
          fileCreatedAt: `${month}-${String(day).padStart(2, '0')}T${String(9 + k).padStart(2, '0')}:00:00.000Z`,
          offset: 2,
          city: month === '2026-08' ? 'Kuopio' : month === '2025-12' ? 'Rovaniemi' : null,
          country: month === '2026-10' ? null : 'Finland',
          name: `IMG_${String(1000 + n)}.${n % 5 === 0 ? 'HEIC' : 'JPG'}`,
          isImage: !isVideo,
          albums: month === '2026-08' ? [ALBUM_ID] : month === '2025-12' ? [SHARED_ALBUM_ID] : [],
          people: k % 2 === 0 ? [PERSON_ID] : [],
          color: palette[n % palette.length]
        })
        n++
      }
    }
  }
  // Two photos with the same name, to test name collisions.
  out[1].name = out[0].name
  // Two camera RAW photos (NEF).
  Object.assign(out[9], { name: 'DSC_0010.NEF', raw: 'preview', orientation: '6' })
  Object.assign(out[10], { name: 'DSC_0011.NEF', raw: 'fullsize' })
  return out
}

export function startMockServer(port = 0): Promise<{ server: Server; url: string; assets: MockAsset[]; requests: string[] }> {
  const assets = makeAssets()
  const byId = new Map(assets.map((a) => [a.id, a]))
  const requests: string[] = []

  const json = (res: ServerResponse, body: unknown, status = 200): void => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }

  const readBody = (req: IncomingMessage): Promise<Record<string, unknown>> =>
    new Promise((resolve) => {
      let data = ''
      req.on('data', (c) => (data += c))
      req.on('end', () => resolve(data ? JSON.parse(data) : {}))
    })

  const filtered = (q: URLSearchParams): MockAsset[] =>
    assets.filter(
      (a) =>
        (!q.get('albumId') || a.albums.includes(q.get('albumId') as string)) &&
        (!q.get('personId') || a.people.includes(q.get('personId') as string))
    )

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    const p = url.pathname
    requests.push(`${req.method} ${p}${url.search}`)
    if (p === '/api/server/version') return json(res, { major: 3, minor: 4, patch: 2 })
    if (req.headers['x-api-key'] !== API_KEY) return json(res, { message: 'Invalid API key' }, 401)

    if (p === '/api/users/me') return json(res, { id: USER_ID, name: 'Test User', email: 'test@example.com' })

    if (p === '/api/timeline/buckets') {
      const counts = new Map<string, number>()
      for (const a of filtered(url.searchParams)) {
        const b = `${a.fileCreatedAt.slice(0, 7)}-01`
        counts.set(b, (counts.get(b) ?? 0) + 1)
      }
      return json(res, [...counts].map(([timeBucket, count]) => ({ timeBucket, count })))
    }
    if (p === '/api/timeline/bucket') {
      const tb = (url.searchParams.get('timeBucket') ?? '').slice(0, 7)
      const rows = filtered(url.searchParams).filter((a) => a.fileCreatedAt.startsWith(tb))
      return json(res, {
        id: rows.map((r) => r.id),
        isImage: rows.map((r) => r.isImage),
        fileCreatedAt: rows.map((r) => r.fileCreatedAt),
        localOffsetHours: rows.map((r) => r.offset),
        ratio: rows.map(() => 1.5),
        city: rows.map((r) => r.city)
      })
    }
    if (p === '/api/albums') {
      // Immich 3.x: one list with own albums and albums shared with you; the owner comes first in
      // albumUsers. The old ?shared= parameter no longer exists.
      if (url.searchParams.has('shared')) return json(res, { message: 'property shared should not exist' }, 400)
      const me = { id: USER_ID, name: 'Test User', email: 'test@example.com' }
      const album = (albumId: string, albumName: string, owner: typeof me, endDate: string, shared: boolean) => ({
        id: albumId,
        albumName,
        assetCount: assets.filter((a) => a.albums.includes(albumId)).length,
        albumThumbnailAssetId: assets.find((a) => a.albums.includes(albumId))?.id ?? null,
        shared,
        albumUsers: [{ user: owner, role: 'owner' }, ...(owner === me ? [] : [{ user: me, role: 'editor' }])],
        endDate
      })
      return json(res, [
        album(ALBUM_ID, 'Summer 2026', me, '2026-08-24T00:00:00.000Z', false),
        album(SHARED_ALBUM_ID, 'Cabin weekend', OTHER_USER, '2025-12-24T00:00:00.000Z', true)
      ])
    }
    if (p === '/api/people') {
      return json(res, {
        people: [
          { id: PERSON_ID, name: 'Aino', isHidden: false },
          { id: id(2, 2), name: '', isHidden: false }
        ],
        hasNextPage: false
      })
    }
    if (p === '/api/search/cities') {
      const seen = new Map<string, MockAsset>()
      for (const a of assets) if (a.city && !seen.has(a.city)) seen.set(a.city, a)
      return json(res, [...seen.values()].map((a) => ({ id: a.id, exifInfo: { city: a.city, country: a.country } })))
    }
    if (p === '/api/search/metadata' && req.method === 'POST') {
      const body = await readBody(req)
      const rows = assets.filter((a) => a.city === body.city && a.isImage)
      const size = Number(body.size ?? 250)
      const page = Number(body.page ?? 1)
      const items = rows.slice((page - 1) * size, page * size)
      return json(res, {
        assets: {
          items: items.map((a) => ({ id: a.id, localDateTime: a.fileCreatedAt, exifInfo: { exifImageWidth: 3000, exifImageHeight: 2000 } })),
          nextPage: page * size < rows.length ? String(page + 1) : null
        }
      })
    }
    const m = p.match(/^\/api\/(assets|people)\/([^/]+)(?:\/(thumbnail|original))?$/)
    if (m) {
      const [, kind, assetId, what] = m
      if (kind === 'people') {
        res.writeHead(200, { 'Content-Type': 'image/png' })
        return res.end(png(96, 96, [200, 150, 120]))
      }
      const a = byId.get(assetId)
      if (!a) return json(res, { message: 'Not found' }, 404)
      if (!what) {
        return json(res, {
          id: a.id,
          originalFileName: a.name,
          fileCreatedAt: a.fileCreatedAt,
          localDateTime: a.fileCreatedAt,
          originalMimeType: a.raw ? 'image/x-nikon-nef' : a.name.endsWith('HEIC') ? 'image/heic' : 'image/jpeg',
          exifInfo: {
            city: a.city,
            country: a.country,
            exifImageWidth: 3000,
            exifImageHeight: 2000,
            orientation: a.orientation ?? null
          }
        })
      }
      if (a.raw && what === 'original') {
        const body = fakeNef()
        res.writeHead(200, { 'Content-Type': 'image/x-nikon-nef', 'Content-Length': body.length })
        return res.end(body)
      }
      if (a.raw && what === 'thumbnail' && url.searchParams.get('size') === 'fullsize') {
        const body = a.raw === 'fullsize' ? fakeJpeg(3000, 2000) : fakeJpeg(1440, 960)
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': body.length })
        return res.end(body)
      }
      const photos = demoPhotos()
      if (photos.length) {
        const body = photos[assets.indexOf(a) % photos.length]
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': body.length })
        // MOCK_SLOW=<ms>: originals arrive gradually, so the download progress is visible.
        const slow = Number(process.env.MOCK_SLOW ?? 0)
        if (what === 'original' && slow > 0) {
          const parts = 10
          const size = Math.ceil(body.length / parts)
          let i = 0
          const next = (): void => {
            if (i >= parts) return void res.end()
            res.write(body.subarray(i * size, (i + 1) * size))
            i++
            setTimeout(next, slow / parts)
          }
          return next()
        }
        return res.end(body)
      }
      const size = what === 'original' ? 900 : url.searchParams.get('size') === 'preview' ? 720 : 240
      const body = png(size, Math.round(size / 1.5), a.color)
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': body.length })
      return res.end(body)
    }
    json(res, { message: `Unknown ${p}` }, 404)
  })

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address()
      const actual = typeof addr === 'object' && addr ? addr.port : port
      resolve({ server, url: `http://127.0.0.1:${actual}`, assets, requests })
    })
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startMockServer(2283).then(({ url }) => console.log(`Mock Immich: ${url}  (API-avain: ${API_KEY})`))
}
