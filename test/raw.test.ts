import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { Basket } from '../src/main/basket.ts'
import { ImmichClient } from '../src/main/immich.ts'
import { addExif, findEmbeddedJpegs, isRawFile, jpegLongEdge, jpgName, readJpeg } from '../src/main/raw.ts'
import type { BasketItem, RawMode } from '../src/shared/types.ts'
import { API_KEY, fakeJpeg, fakeNef, startMockServer, type MockAsset } from './mock-server.ts'

describe('RAW detection', () => {
  it('recognises RAW files by extension and MIME type', () => {
    for (const name of ['DSC_0001.NEF', 'IMG_1.cr2', 'IMG_2.CR3', 'a.arw', 'b.dng', 'c.RAF', 'd.orf', 'e.rw2']) {
      assert.ok(isRawFile(name), name)
    }
    for (const name of ['IMG_1.JPG', 'IMG_2.HEIC', 'x.png', 'nef', 'video.mp4']) assert.ok(!isRawFile(name), name)
    assert.ok(isRawFile('photo', 'image/x-nikon-nef'))
    assert.ok(isRawFile('photo', 'image/dng'))
    assert.ok(!isRawFile('photo', 'image/jpeg'))
    assert.equal(jpgName('DSC_0001.NEF'), 'DSC_0001.jpg')
    assert.equal(jpgName('noext'), 'noext.jpg')
  })
})

describe('embedded JPEG', () => {
  it('measures a JPEG and skips lossless sensor data and broken starts', () => {
    assert.deepEqual(readJpeg(fakeJpeg(640, 480)), { width: 640, height: 480, start: 0, end: fakeJpeg(640, 480).length })
    assert.equal(readJpeg(fakeJpeg(640, 480, 0xc3)), null, 'lossless JPEG is not a photo')
    const found = findEmbeddedJpegs(fakeNef())
    assert.deepEqual(
      found.map((j) => [j.width, j.height]),
      [
        [3000, 2000],
        [160, 120]
      ]
    )
    const largest = fakeNef().subarray(found[0].start, found[0].end)
    assert.equal(jpegLongEdge(Buffer.from(largest)), 3000)
  })

  it('adds orientation and date as EXIF, once', () => {
    const jpeg = fakeJpeg(300, 200)
    const out = addExif(jpeg, { orientation: 6, dateTaken: '2026-10-12T11:00:00.000Z' })
    assert.equal(out.readUInt16BE(2), 0xffe1)
    assert.equal(out.toString('latin1', 6, 12), 'Exif\0\0')
    const tiff = out.subarray(12)
    assert.equal(tiff.toString('latin1', 0, 2), 'II')
    // IFD0 entry 1: Orientation = 6.
    assert.equal(tiff.readUInt16LE(10), 0x0112)
    assert.equal(tiff.readUInt16LE(18), 6)
    assert.ok(out.toString('latin1').includes('2026:10:12 11:00:00'))
    assert.deepEqual(readJpeg(out)?.width, 300, 'still a valid JPEG')
    assert.equal(addExif(out, { orientation: 3 }), out, 'existing EXIF is kept')
    assert.equal(addExif(jpeg, { orientation: 1 }), jpeg, 'nothing to add for normal orientation and no date')
  })
})

describe('RAW photos in the basket', () => {
  let url = ''
  let assets: MockAsset[] = []
  let close: () => void = () => undefined
  let requests: string[] = []
  before(async () => {
    const m = await startMockServer(0)
    url = m.url
    assets = m.assets
    requests = m.requests
    close = () => m.server.close()
  })
  after(() => close())

  const setup = (mode: { value: RawMode }) => {
    const dir = mkdtempSync(join(tmpdir(), 'immich-raw-'))
    const folder = join(dir, 'out')
    const client = new ImmichClient(url, API_KEY)
    const basket = new Basket({ dataDir: dir, getFolder: () => folder, getClient: () => client, onChange: () => undefined, getRawMode: () => mode.value })
    return { dir, folder, basket }
  }
  const settle = async (basket: Basket, done: (items: BasketItem[]) => boolean): Promise<BasketItem[]> => {
    for (let i = 0; i < 200 && !done(basket.list()); i++) await new Promise((r) => setTimeout(r, 25))
    return basket.list()
  }
  const rawIds = (): string[] => assets.filter((a) => a.raw).map((a) => a.id)

  it('asks first, then converts or keeps the RAW file as chosen', async () => {
    const mode = { value: 'ask' as RawMode }
    const { dir, folder, basket } = setup(mode)
    const [noPreview, withFull] = rawIds()
    basket.add([noPreview, withFull, assets[0].id])
    let items = await settle(basket, (l) => l.every((x) => x.status === 'choice' || x.status === 'ready'))
    assert.deepEqual(
      items.map((x) => [x.status, x.raw ?? null]),
      [
        ['choice', 'NEF'],
        ['choice', 'NEF'],
        ['ready', null]
      ]
    )
    assert.ok(!requests.some((r) => r.includes(`${noPreview}/original`)), 'nothing is downloaded before the choice')

    basket.chooseRaw(true, [noPreview])
    basket.chooseRaw(false, [withFull])
    items = await settle(basket, (l) => l.every((x) => x.status === 'ready' || x.status === 'error'))
    assert.ok(items.every((x) => x.status === 'ready'), JSON.stringify(items))
    const converted = items.find((x) => x.id === noPreview) as BasketItem
    assert.equal(converted.fileName, 'DSC_0010.jpg')
    assert.equal(converted.converted, true)
    const kept = items.find((x) => x.id === withFull) as BasketItem
    assert.equal(kept.fileName, 'DSC_0011.NEF')
    assert.equal(kept.converted, false)

    // Immich only had its preview, so the full-size JPEG embedded in the NEF was used, with the
    // RAW file's orientation added.
    const jpg = readFileSync(join(folder, 'DSC_0010.jpg'))
    assert.equal(jpegLongEdge(jpg), 3000)
    assert.equal(jpg.toString('latin1', 6, 12), 'Exif\0\0')
    assert.equal(jpg.subarray(12).readUInt16LE(18), 6)
    assert.ok(readdirSync(folder).includes('DSC_0011.NEF'))
    rmSync(dir, { recursive: true, force: true })
  })

  it('converts automatically with "yes", using Immich full-size image when available', async () => {
    const mode = { value: 'yes' as RawMode }
    const { dir, folder, basket } = setup(mode)
    const withFull = rawIds()[1]
    requests.length = 0
    basket.add([withFull])
    const items = await settle(basket, (l) => l.every((x) => x.status === 'ready' || x.status === 'error'))
    assert.equal(items[0].status, 'ready', JSON.stringify(items))
    assert.equal(items[0].converted, true)
    assert.ok(!requests.some((r) => r.includes('/original')), 'the RAW original is not needed')
    const jpg = readFileSync(join(folder, 'DSC_0011.jpg'))
    assert.equal(jpegLongEdge(jpg), 3000)
    assert.ok(!jpg.subarray(0, 400).includes(Buffer.from([0x12, 0x01])), 'no orientation added to an already rotated image')
    rmSync(dir, { recursive: true, force: true })
  })

  it('applies a setting changed while photos wait for a choice', async () => {
    const mode = { value: 'ask' as RawMode }
    const { dir, folder, basket } = setup(mode)
    basket.add(rawIds())
    await settle(basket, (l) => l.every((x) => x.status === 'choice'))
    mode.value = 'no'
    basket.pump()
    const items = await settle(basket, (l) => l.every((x) => x.status === 'ready'))
    assert.deepEqual(items.map((x) => x.fileName), ['DSC_0010.NEF', 'DSC_0011.NEF'])
    assert.ok(existsSync(join(folder, 'DSC_0010.NEF')))
    rmSync(dir, { recursive: true, force: true })
  })
})
