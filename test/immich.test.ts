import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { Basket, MAX_ORIGINAL_BYTES, safeFileName } from '../src/main/basket.ts'
import { ImmichClient, isInsecureHttpUrl, localDay, normalizeServerUrl, parseBucketAssets } from '../src/main/immich.ts'
import { langFromLocale, resolveLang, setLang, t } from '../src/shared/i18n.ts'
import { isValidId, sortBasket, type BasketItem } from '../src/shared/types.ts'
import { CHECK_INTERVAL_MS, isCheckDue, isNewerVersion } from '../src/main/updateSchedule.ts'
import { ALBUM_ID, API_KEY, PERSON_ID, startMockServer, type MockAsset } from './mock-server.ts'

let url = ''
let assets: MockAsset[] = []
let stop: () => void = () => undefined

before(async () => {
  setLang('fi')
  const s = await startMockServer()
  url = s.url
  assets = s.assets
  stop = () => s.server.close()
})
after(() => stop())

describe('languages', () => {
  it('uses Finnish only for a Finnish system, English otherwise', () => {
    assert.equal(langFromLocale('fi-FI'), 'fi')
    assert.equal(langFromLocale('fi'), 'fi')
    assert.equal(langFromLocale('en-US'), 'en')
    assert.equal(langFromLocale('sv-FI'), 'en')
    assert.equal(langFromLocale('de-DE'), 'en')
    assert.equal(langFromLocale(''), 'en')
    assert.equal(resolveLang('auto', 'de-DE'), 'en')
    assert.equal(resolveLang('fi', 'de-DE'), 'fi')
    assert.equal(resolveLang('en', 'fi-FI'), 'en')
  })

  it('picks the plural form and fills in variables', () => {
    setLang('en')
    assert.equal(t('photos', { n: 1 }), '1 photo')
    assert.equal(t('photos', { n: 3 }), '3 photos')
    assert.equal(t('mini.back', { key: 'Ctrl+M' }), 'Back to full view (Ctrl+M)')
    setLang('fi')
    assert.equal(t('photos', { n: 1 }), '1 kuva')
    assert.equal(t('photos', { n: 3 }), '3 kuvaa')
  })

  it('returns errors in the selected language', async () => {
    setLang('en')
    try {
      await assert.rejects(new ImmichClient(url, 'wrong').connect(), /The API key is not valid/)
    } finally {
      setLang('fi')
    }
  })
})

describe('helpers', () => {
  it('normalises the server address', () => {
    assert.equal(normalizeServerUrl('photos.example.com/'), 'https://photos.example.com')
    assert.equal(normalizeServerUrl('https://photos.example.com/api/'), 'https://photos.example.com')
  })

  it('flags plain http only for remote servers', () => {
    assert.equal(isInsecureHttpUrl('http://photos.example.com'), true)
    assert.equal(isInsecureHttpUrl('http://photos.example.com:8080/api'), true)
    assert.equal(isInsecureHttpUrl('http://127.0.0.1:2283'), false)
    assert.equal(isInsecureHttpUrl('http://localhost:2283'), false)
    assert.equal(isInsecureHttpUrl('http://[::1]:2283'), false)
    assert.equal(isInsecureHttpUrl('http://work.pc.local'), true)
    assert.equal(isInsecureHttpUrl('photos.example.com'), false, 'without a scheme the address becomes https')
    assert.equal(isInsecureHttpUrl('https://photos.example.com'), false)
  })

  it('validates the id shape', () => {
    assert.ok(isValidId('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'))
    assert.ok(!isValidId('../etc/passwd'))
    assert.ok(!isValidId('abc'))
    assert.ok(!isValidId(''))
    assert.ok(!isValidId(42))
    assert.ok(!isValidId(null))
  })

  it('computes the local day with the time zone offset', () => {
    assert.equal(localDay('2026-05-01T23:30:00.000Z', 2), '2026-05-02')
    assert.equal(localDay('2026-05-01T23:30:00.000Z', 0), '2026-05-01')
  })

  it('parses the columnar month response and skips videos', () => {
    const rows = parseBucketAssets({
      id: ['a', 'b'],
      isImage: [true, false],
      fileCreatedAt: ['2026-01-01T10:00:00Z', '2026-01-01T11:00:00Z'],
      localOffsetHours: [2, 2],
      ratio: [1.5, 1],
      city: ['Kuopio', null]
    })
    assert.deepEqual(rows, [{ id: 'a', day: '2026-01-01', ratio: 1.5, city: 'Kuopio' }])
  })

  it('removes characters that Windows does not allow', () => {
    assert.equal(safeFileName('a:b?c*.jpg'), 'a_b_c_.jpg')
    assert.equal(safeFileName('   '), 'photo.jpg')
    assert.equal(safeFileName('..\\..\\evil.jpg'), '.._.._evil.jpg')
    // Reserved device names and over-long names must not end up as a file name.
    assert.equal(safeFileName('CON.jpg'), '_CON.jpg')
    assert.equal(safeFileName('NUL'), '_NUL')
    assert.equal(safeFileName('com1'), '_com1')
    const long = safeFileName(`${'x'.repeat(300)}.jpg`)
    assert.ok(long.length <= 180 && long.endsWith('.jpg'), long.length.toString())
  })
})

describe('ImmichClient', () => {
  it('connects and fetches the user', async () => {
    const info = await new ImmichClient(url, API_KEY).connect()
    assert.equal(info.serverVersion, '3.4.2')
    assert.equal(info.userName, 'Test User')
    assert.equal(info.versionWarning, null)
  })

  it('rejects a wrong key with a clear message', async () => {
    await assert.rejects(new ImmichClient(url, 'wrong').connect(), /API-avain ei kelpaa/)
  })

  it('fetches timeline months and photos without videos', async () => {
    const c = new ImmichClient(url, API_KEY)
    const buckets = await c.timeBuckets({})
    assert.equal(buckets.length, 3)
    assert.equal(buckets[0].count, 21)
    const oct = await c.timeBucket(buckets[0].timeBucket, {})
    assert.equal(oct.length, 20, 'the one video in the month is skipped')
  })

  it('filters by album and person', async () => {
    const c = new ImmichClient(url, API_KEY)
    assert.equal((await c.allTimelineAssets({ albumId: ALBUM_ID })).length, 20)
    const person = await c.allTimelineAssets({ personId: PERSON_ID })
    assert.ok(person.length > 0 && person.length < 61)
  })

  it('fetches albums, named people and cities', async () => {
    const c = new ImmichClient(url, API_KEY)
    const albums = await c.albums()
    assert.deepEqual(
      albums.map((a) => [a.albumName, a.sharedWithMe, a.ownerName ?? null, a.assetCount]),
      [
        ['Summer 2026', false, null, 21],
        ['Cabin weekend', true, 'Aino Virtanen', 21]
      ]
    )
    // A shared album opens like your own: its photos come from the same timeline endpoints.
    const photos = await c.allTimelineAssets({ albumId: albums[1].id })
    assert.equal(photos.length, 20, "21 items, one of them a video")
    assert.deepEqual((await c.people()).map((p) => p.name), ['Aino'])
    assert.deepEqual((await c.cities()).map((x) => x.city), ['Kuopio', 'Rovaniemi'])
    assert.equal((await c.cityAssets('Kuopio')).length, 20)
  })

  it('asks fetch never to follow redirects', async () => {
    // A cross-origin redirect would forward the x-api-key header to the redirect target.
    const inits: (RequestInit | undefined)[] = []
    const client = new ImmichClient('http://127.0.0.1:1', 'key', (_input, init) => {
      inits.push(init)
      return Promise.resolve(Response.json([]))
    })
    await client.timeBuckets({})
    await client.raw('/assets/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/original')
    assert.ok(inits.length >= 2)
    assert.ok(inits.every((i) => i?.redirect === 'error'), JSON.stringify(inits))
  })

  it('does not send the API key to a redirect target', async () => {
    let leaked: string | undefined
    const target = http.createServer((req, res) => {
      leaked = req.headers['x-api-key'] as string | undefined
      res.end('[]')
    })
    const redirector = http.createServer((_req, res) => {
      res.writeHead(302, { location: `http://127.0.0.1:${(target.address() as AddressInfo).port}/api/timeline/buckets` })
      res.end()
    })
    await new Promise<void>((r) => target.listen(0, '127.0.0.1', r))
    await new Promise<void>((r) => redirector.listen(0, '127.0.0.1', r))
    const port = (redirector.address() as AddressInfo).port
    try {
      const client = new ImmichClient(`http://127.0.0.1:${port}`, 'secret-key')
      await assert.rejects(client.timeBuckets({}), /fetch failed/)
      assert.equal(leaked, undefined, 'the redirect target must not receive the API key')
    } finally {
      redirector.close()
      target.close()
    }
  })
})

/** Windows has no such modes: there the folder's own permissions apply. */
function assertPrivate(path: string, message: string): void {
  if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o777, 0o600, message)
}

describe('Basket', () => {
  it('downloads originals to the folder and handles name collisions', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'immich-basket-'))
    const folder = join(dir, 'Photo Picker')
    const client = new ImmichClient(url, API_KEY)
    let last: BasketItem[] = []
    const basket = new Basket({ dataDir: dir, getFolder: () => folder, getClient: () => client, onChange: (i) => (last = i) })

    const ids = assets.slice(0, 5).map((a) => a.id)
    assert.equal(basket.add(ids), 5)
    assert.equal(basket.add(ids.slice(0, 2)), 0, 'the same photo is not added twice')

    for (let i = 0; i < 100 && basket.list().some((x) => x.status !== 'ready'); i++) {
      await new Promise((r) => setTimeout(r, 50))
    }
    const items = basket.list()
    assert.ok(items.every((x) => x.status === 'ready'), JSON.stringify(items))
    // The date taken is stored so the basket can be sorted by it.
    for (const it of items) {
      assert.equal(it.takenAt, assets.find((x) => x.id === it.id)?.fileCreatedAt)
    }
    const files = readdirSync(folder).sort()
    assert.equal(files.length, 5)
    assert.ok(files.includes('IMG_1001.JPG') && files.includes('IMG_1001 (2).JPG'), files.join(', '))
    assert.ok(!files.some((f) => f.endsWith('.part')))
    assert.ok(statSync(join(folder, files[0])).size > 1000)
    assertPrivate(join(folder, files[0]), 'downloaded photos are readable only by the user')

    const ready = basket.readyPaths([ids[1], ids[0], 'not-in-basket'])
    assert.equal(ready.paths.length, 2)
    assert.deepEqual(ready.ids, [ids[1], ids[0]], 'the drag order follows the given order')
    assert.equal(ready.skipped, 0, 'an id outside the basket is not counted as skipped')
    assert.ok(last.length === 5)

    // Dragged mark and clearing it.
    basket.markDragged(ready.ids)
    assert.equal(basket.list().filter((x) => x.draggedAt).length, 2)
    basket.resetDragged([ids[0]])
    assert.deepEqual(
      basket.list().filter((x) => x.draggedAt).map((x) => x.id),
      [ids[1]]
    )

    // The state survives a restart.
    basket.flush()
    assertPrivate(join(dir, 'basket.json'), 'the basket state is readable only by the user')
    const again = new Basket({ dataDir: dir, getFolder: () => folder, getClient: () => null, onChange: () => undefined })
    assert.equal(again.list().filter((x) => x.status === 'ready').length, 5)
    assert.equal(again.list().filter((x) => x.draggedAt).length, 1, 'the dragged mark is kept')

    const res = await again.clear(true)
    assert.deepEqual(res, { removedItems: 5, deletedFiles: 5 })
    assert.ok(!existsSync(join(folder, files[0])))
    rmSync(dir, { recursive: true, force: true })
  })

  it('does not trust basket.json paths outside the basket folder or malformed ids', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'immich-basket-'))
    const folder = join(dir, 'Photo Picker')
    const outside = join(dir, 'outside.txt')
    writeFileSync(outside, 'secret')
    const idOk = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
    const idDl = 'cccccccc-dddd-eeee-ffff-000000000000'
    const idErr = 'bbbbbbbb-cccc-dddd-eeee-111111111111'
    writeFileSync(
      join(dir, 'basket.json'),
      JSON.stringify([
        { id: idOk, addedAt: 1, status: 'ready', progress: 1, fileName: 'outside.txt', path: outside, error: null, draggedAt: null, takenAt: null },
        { id: 'not-a-valid/../id', addedAt: 2, status: 'ready', progress: 1, fileName: 'x.jpg', path: join(folder, 'x.jpg'), error: null },
        { id: idDl, addedAt: 3, status: 'downloading', progress: 0.5, fileName: null, path: null, error: null },
        { id: idErr, addedAt: 4, status: 'error', progress: 0, fileName: 'outside.txt', path: outside, error: 'x' }
      ])
    )
    const basket = new Basket({ dataDir: dir, getFolder: () => folder, getClient: () => null, onChange: () => undefined })
    const items = basket.list()
    assert.equal(items.length, 3, 'a malformed id is dropped')
    const tampered = items.find((i) => i.id === idOk)
    assert.equal(tampered?.status, 'queued', 'a path outside the folder is not accepted')
    assert.equal(tampered?.path, null)
    assert.equal(items.find((i) => i.id === idDl)?.status, 'queued', 'an interrupted download is re-queued')
    // The path of an errored item is nulled too, so clear(true) cannot delete it.
    assert.equal(items.find((i) => i.id === idErr)?.path, null)
    // No file from outside the folder may end up in a drag-out.
    assert.equal(basket.readyPaths([idOk]).paths.length, 0)
    const res = await basket.clear(true)
    assert.equal(res.deletedFiles, 0, 'a file outside the folder is not deleted')
    assert.ok(existsSync(outside), 'the outside file survives')
    rmSync(dir, { recursive: true, force: true })
  })

  it('rejects an oversized download', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'immich-basket-'))
    const folder = join(dir, 'out')
    const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
    const client = new ImmichClient('http://127.0.0.1:1', 'key', (input) => {
      const u = String(input)
      if (u.includes('/original')) {
        return Promise.resolve(new Response('x', { status: 200, headers: { 'content-length': String(MAX_ORIGINAL_BYTES + 1) } }))
      }
      return Promise.resolve(Response.json({ id, originalFileName: 'big.jpg', fileCreatedAt: '2026-01-01T00:00:00.000Z' }))
    })
    const basket = new Basket({ dataDir: dir, getFolder: () => folder, getClient: () => client, onChange: () => undefined })
    basket.add([id])
    for (let i = 0; i < 100 && basket.list()[0]?.status !== 'error'; i++) {
      await new Promise((r) => setTimeout(r, 50))
    }
    const item = basket.list()[0]
    assert.equal(item.status, 'error')
    assert.match(item.error ?? '', /liian suuri/)
    assert.ok(!existsSync(join(folder, 'big.jpg')), 'the oversized file is not left on disk')
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('basket order', () => {
  const item = (id: string, addedAt: number, takenAt: string | null): BasketItem => ({
    id,
    addedAt,
    takenAt,
    status: 'ready',
    progress: 1,
    fileName: null,
    path: null,
    error: null
  })
  const items = [
    item('a', 1, '2026-08-01T10:00:00.000Z'),
    item('b', 2, '2025-12-24T10:00:00.000Z'),
    item('c', 3, null),
    item('d', 4, '2026-10-03T10:00:00.000Z')
  ]
  const ids = (list: BasketItem[]): string => list.map((x) => x.id).join('')

  it('sorts by date added in both directions', () => {
    assert.equal(ids(sortBasket(items, 'added-asc')), 'abcd')
    assert.equal(ids(sortBasket(items, 'added-desc')), 'dcba')
  })

  it('sorts by date taken in both directions, unknown dates last', () => {
    assert.equal(ids(sortBasket(items, 'taken-asc')), 'badc')
    assert.equal(ids(sortBasket(items, 'taken-desc')), 'dabc')
  })
})

describe('update schedule', () => {
  const now = Date.parse('2026-11-30T10:00:00Z')

  it('is due when the app has never checked', () => {
    assert.equal(isCheckDue(null, now), true)
    assert.equal(isCheckDue(undefined, now), true)
  })

  it('is due once a day has passed', () => {
    assert.equal(isCheckDue(now - CHECK_INTERVAL_MS + 60_000, now), false)
    assert.equal(isCheckDue(now - CHECK_INTERVAL_MS, now), true)
    assert.equal(isCheckDue(now - 3 * CHECK_INTERVAL_MS, now), true)
  })

  it('compares versions for the macOS update check', () => {
    assert.equal(isNewerVersion('1.0.8', '1.0.7'), true)
    assert.equal(isNewerVersion('v1.0.10', '1.0.9'), true)
    assert.equal(isNewerVersion('1.1.0', '1.0.99'), true)
    assert.equal(isNewerVersion('2.0.0', '1.9.9'), true)
    assert.equal(isNewerVersion('1.0.7', '1.0.7'), false)
    assert.equal(isNewerVersion('1.0.6', '1.0.7'), false)
    assert.equal(isNewerVersion('1.0.8-beta.1', '1.0.7'), true)
    assert.equal(isNewerVersion('', '1.0.7'), false)
  })

  it('is due when the last check is in the future (clock changed)', () => {
    assert.equal(isCheckDue(now + 60_000, now), true)
  })
})
