// RAW photos: detection and conversion to JPG. No Electron dependency, so it can be tested.
//
// Photobook and other desktop apps usually cannot open camera RAW files (NEF, CR2, ARW, ...).
// A JPG is made from the best image available, without decoding the RAW data itself:
//   1. Immich's full-size JPEG (GET /assets/{id}/thumbnail?size=fullsize), when the server has
//      generated it. Already rotated and colour-managed by Immich.
//   2. Otherwise the JPEG that the camera embeds in the RAW file. Almost every camera stores a
//      full-size or large JPEG there; the largest one is used and the photo's orientation and
//      date are written into it as EXIF.

/** File extensions of camera RAW formats (lower case, without the dot). */
const RAW_EXTENSIONS = new Set([
  '3fr', 'ari', 'arw', 'bay', 'cap', 'cr2', 'cr3', 'crw', 'dcr', 'dcs', 'dng', 'drf', 'eip', 'erf',
  'fff', 'gpr', 'iiq', 'k25', 'kdc', 'mdc', 'mef', 'mos', 'mrw', 'nef', 'nrw', 'orf', 'ori', 'pef',
  'ptx', 'pxn', 'raf', 'raw', 'rw2', 'rwl', 'rwz', 'sr2', 'srf', 'srw', 'x3f'
])

/** Whether the original is a camera RAW file, by its MIME type or file extension. */
export function isRawFile(fileName: string, mimeType?: string | null): boolean {
  const mime = (mimeType ?? '').toLowerCase()
  if (mime === 'image/dng' || mime === 'image/x-adobe-dng' || mime === 'image/x-dcraw') return true
  if (/^image\/x-(nikon|canon|sony|fuji|olympus|panasonic|pentax|samsung|sigma|kodak|minolta|leica|hasselblad|phaseone|epson|mamiya|arri)-/.test(mime)) {
    return true
  }
  const dot = fileName.lastIndexOf('.')
  return dot >= 0 && RAW_EXTENSIONS.has(fileName.slice(dot + 1).toLowerCase())
}

/** Upper-case extension of the file name ("NEF"), for showing the format. */
export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot >= 0 ? fileName.slice(dot + 1).toUpperCase() : ''
}

/** "DSC_0001.NEF" → "DSC_0001.jpg". */
export function jpgName(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return `${dot > 0 ? fileName.slice(0, dot) : fileName}.jpg`
}

export interface JpegInfo {
  width: number
  height: number
  /** Start and end (exclusive) of the JPEG in the buffer it was found in. */
  start: number
  end: number
}

// Start-of-frame markers of ordinary (Huffman, 8-bit) JPEG images: baseline, extended, progressive.
// Lossless JPEG (0xC3), which some RAW formats use for the sensor data, is not a photo.
const PHOTO_SOF = new Set([0xc0, 0xc1, 0xc2])

/**
 * Walks one JPEG that starts at `start` (FF D8). Returns its size and extent, or null if the bytes
 * are not a complete JPEG photo.
 */
export function readJpeg(buf: Buffer, start = 0): JpegInfo | null {
  if (buf[start] !== 0xff || buf[start + 1] !== 0xd8) return null
  let pos = start + 2
  let width = 0
  let height = 0
  let photo = false
  while (pos + 2 <= buf.length) {
    if (buf[pos] !== 0xff) return null
    let marker = buf[pos + 1]
    // Fill bytes (FF FF ...) before a marker are allowed.
    while (marker === 0xff && pos + 2 < buf.length) {
      pos++
      marker = buf[pos + 1]
    }
    if (marker === 0xd9) {
      return photo && width > 0 && height > 0 ? { width, height, start, end: pos + 2 } : null
    }
    if (marker === 0x00 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) return null
    if (pos + 4 > buf.length) return null
    const len = buf.readUInt16BE(pos + 2)
    if (len < 2 || pos + 2 + len > buf.length) return null
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (!PHOTO_SOF.has(marker)) return null
      if (len < 7) return null
      height = buf.readUInt16BE(pos + 5)
      width = buf.readUInt16BE(pos + 7)
      photo = true
    }
    pos += 2 + len
    if (marker === 0xda) {
      // Entropy-coded data runs until the next marker: FF followed by something other than
      // 00 (stuffed byte) or D0–D7 (restart markers).
      for (;;) {
        const ff = buf.indexOf(0xff, pos)
        if (ff < 0 || ff + 1 >= buf.length) return null
        const next = buf[ff + 1]
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7) || next === 0xff) {
          pos = next === 0xff ? ff + 1 : ff + 2
          continue
        }
        pos = ff
        break
      }
    }
  }
  return null
}

const SOI = Buffer.from([0xff, 0xd8, 0xff])

/** All complete JPEG photos inside a RAW file (previews and thumbnails), largest first. */
export function findEmbeddedJpegs(buf: Buffer): JpegInfo[] {
  const found: JpegInfo[] = []
  let pos = 0
  for (;;) {
    const at = buf.indexOf(SOI, pos)
    if (at < 0) break
    const jpeg = readJpeg(buf, at)
    if (jpeg) {
      found.push(jpeg)
      pos = jpeg.end
    } else {
      pos = at + 2
    }
  }
  return found.sort((a, b) => b.width * b.height - a.width * a.height)
}


/** Long edge of a JPEG, or 0 if it is not one. */
export function jpegLongEdge(buf: Buffer): number {
  const info = readJpeg(buf, 0)
  return info ? Math.max(info.width, info.height) : 0
}

/** Whether the JPEG already has an EXIF block (APP1 "Exif"). */
function hasExif(jpeg: Buffer): boolean {
  let pos = 2
  while (pos + 4 <= jpeg.length && jpeg[pos] === 0xff) {
    const marker = jpeg[pos + 1]
    if (marker === 0xda || marker === 0xd9) return false
    const len = jpeg.readUInt16BE(pos + 2)
    if (marker === 0xe1 && jpeg.toString('latin1', pos + 4, pos + 10) === 'Exif\0\0') return true
    pos += 2 + len
  }
  return false
}

export interface ExifFields {
  /** EXIF orientation 1–8; written only when the pixels are not already rotated. */
  orientation?: number | null
  /** Local date and time taken, as "YYYY-MM-DDTHH:MM:SS..." (Immich localDateTime). */
  dateTaken?: string | null
}

/**
 * Adds a minimal EXIF block with the orientation and date taken, so the other app shows the photo
 * the right way up and can sort it by date. A JPEG that already has EXIF is returned unchanged.
 */
export function addExif(jpeg: Buffer, fields: ExifFields): Buffer {
  if (hasExif(jpeg)) return jpeg
  const orientation = fields.orientation && fields.orientation >= 2 && fields.orientation <= 8 ? fields.orientation : null
  const m = (fields.dateTaken ?? '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/)
  const date = m ? `${m[1]}:${m[2]}:${m[3]} ${m[4]}:${m[5]}:${m[6]}\0` : null
  if (!orientation && !date) return jpeg

  // TIFF structure, little-endian: header (8), IFD0, then the Exif IFD and the date string.
  const ifd0Count = (orientation ? 1 : 0) + (date ? 1 : 0)
  const ifd0Size = 2 + ifd0Count * 12 + 4
  const exifIfdOffset = 8 + ifd0Size
  const exifIfdSize = date ? 2 + 12 + 4 : 0
  const dateOffset = exifIfdOffset + exifIfdSize
  const tiff = Buffer.alloc(dateOffset + (date ? 20 : 0))
  tiff.write('II', 0, 'latin1')
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  let p = 8
  tiff.writeUInt16LE(ifd0Count, p)
  p += 2
  if (orientation) {
    tiff.writeUInt16LE(0x0112, p) // Orientation
    tiff.writeUInt16LE(3, p + 2) // SHORT
    tiff.writeUInt32LE(1, p + 4)
    tiff.writeUInt16LE(orientation, p + 8)
    p += 12
  }
  if (date) {
    tiff.writeUInt16LE(0x8769, p) // Exif IFD pointer
    tiff.writeUInt16LE(4, p + 2) // LONG
    tiff.writeUInt32LE(1, p + 4)
    tiff.writeUInt32LE(exifIfdOffset, p + 8)
    p += 12
  }
  tiff.writeUInt32LE(0, p) // no next IFD
  if (date) {
    p = exifIfdOffset
    tiff.writeUInt16LE(1, p)
    tiff.writeUInt16LE(0x9003, p + 2) // DateTimeOriginal
    tiff.writeUInt16LE(2, p + 4) // ASCII
    tiff.writeUInt32LE(20, p + 6)
    tiff.writeUInt32LE(dateOffset, p + 10)
    tiff.writeUInt32LE(0, p + 14)
    tiff.write(date, dateOffset, 'latin1')
  }
  const header = Buffer.from('Exif\0\0', 'latin1')
  const app1 = Buffer.alloc(4)
  app1.writeUInt16BE(0xffe1, 0)
  app1.writeUInt16BE(2 + header.length + tiff.length, 2)
  return Buffer.concat([jpeg.subarray(0, 2), app1, header, tiff, jpeg.subarray(2)])
}

/** Parses Immich's EXIF orientation ("6", 6, null) into 1–8, or null. */
export function parseOrientation(value: unknown): number | null {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : null
}
