// Immich API client. No Electron dependency, so it can be tested with plain Node.
// All requests go to the server's /api path with the x-api-key header.

import { t } from '../shared/i18n.ts'
import { parseOrientation } from './raw.ts'
import type {
  Album,
  Asset,
  AssetDetails,
  City,
  ConnectionInfo,
  Person,
  TimeBucket,
  TimelineFilter
} from '../shared/types'

/** Major version the app is written against. */
export const SUPPORTED_MAJOR = 3

export class ImmichError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Cleans up the address the user entered: removes trailing slashes and an /api suffix. */
export function normalizeServerUrl(input: string): string {
  let url = input.trim()
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`
  url = url.replace(/\/+$/, '')
  url = url.replace(/\/api$/i, '')
  return url
}

/**
 * true if the address is plain http:// and the host is not local. The API key must not
 * go over an unencrypted connection, so such an address has to be rejected before connecting.
 */
export function isInsecureHttpUrl(input: string): boolean {
  try {
    const u = new URL(normalizeServerUrl(input))
    if (u.protocol !== 'http:') return false
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '::1' && !host.endsWith('.localhost')
  } catch {
    return false
  }
}

/** Computes the photo's local day from the UTC time and the time zone offset. */
export function localDay(fileCreatedAt: string, offsetHours: number | null | undefined): string {
  const t = Date.parse(fileCreatedAt)
  if (Number.isNaN(t)) return fileCreatedAt.slice(0, 10)
  const shifted = new Date(t + (offsetHours ?? 0) * 3600_000)
  return shifted.toISOString().slice(0, 10)
}

type Json = Record<string, unknown>

/**
 * Converts a timeline month response into rows. Immich v2+ returns it in columnar form
 * ({ id: [...], isImage: [...], ... }); the older shape was an array of objects. Both are handled.
 */
export function parseBucketAssets(body: unknown): Asset[] {
  const out: Asset[] = []
  if (Array.isArray(body)) {
    for (const a of body as Json[]) {
      if (a.type && a.type !== 'IMAGE') continue
      const created = String(a.localDateTime ?? a.fileCreatedAt ?? '')
      out.push({
        id: String(a.id),
        day: created.slice(0, 10),
        ratio: 1,
        city: ((a.exifInfo as Json | undefined)?.city as string | undefined) ?? null
      })
    }
    return out
  }
  const cols = body as Json
  const ids = (cols.id as string[] | undefined) ?? []
  const isImage = cols.isImage as boolean[] | undefined
  const created = (cols.fileCreatedAt as string[] | undefined) ?? []
  const offsets = cols.localOffsetHours as (number | null)[] | undefined
  const ratios = cols.ratio as (number | null)[] | undefined
  const cities = cols.city as (string | null)[] | undefined
  for (let i = 0; i < ids.length; i++) {
    if (isImage && isImage.at(i) === false) continue
    out.push({
      id: ids[i],
      day: localDay(created.at(i) ?? '', offsets?.at(i)),
      ratio: ratios?.at(i) || 1,
      city: cities?.at(i) ?? null
    })
  }
  return out
}

export interface FetchLike {
  (input: string, init?: RequestInit): Promise<Response>
}

export class ImmichClient {
  readonly base: string
  private readonly apiKey: string
  private readonly fetchImpl: FetchLike
  /** Whether to send size=MONTH with timeline requests (older versions require it). */
  private bucketSizeParam: boolean | null = null
  /** The signed-in user's id, to tell own albums from albums shared with them. */
  private userId: string | null = null

  constructor(serverUrl: string, apiKey: string, fetchImpl: FetchLike = fetch) {
    this.base = `${normalizeServerUrl(serverUrl)}/api`
    this.apiKey = apiKey
    this.fetchImpl = fetchImpl
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    return { 'x-api-key': this.apiKey, Accept: 'application/json', ...extra }
  }

  url(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const u = new URL(this.base + path)
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined) u.searchParams.set(k, String(v))
      }
    }
    return u.toString()
  }

  // Redirects are never followed: a cross-origin redirect would forward the x-api-key header
  // to the redirect target, leaking the key to another host.
  /** Raw request, e.g. for image files. Returns the Response as is. */
  async raw(path: string, query?: Record<string, string | number | boolean | undefined>, signal?: AbortSignal): Promise<Response> {
    const res = await this.fetchImpl(this.url(path, query), {
      headers: this.headers({ Accept: '*/*' }),
      signal,
      redirect: 'error'
    })
    if (!res.ok) throw await this.toError(res)
    return res
  }

  private async toError(res: Response): Promise<ImmichError> {
    let detail = ''
    try {
      const body = (await res.json()) as Json
      detail = String(body.message ?? body.error ?? '')
    } catch {
      /* not a JSON response */
    }
    const base =
      res.status === 401
        ? t('err.invalidKey')
        : res.status === 403
          ? t('err.forbidden')
          : t('err.server', { status: res.status })
    return new ImmichError(detail ? `${base}: ${detail}` : base, res.status)
  }

  private async get<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Promise<T> {
    const res = await this.fetchImpl(this.url(path, query), { headers: this.headers(), redirect: 'error' })
    if (!res.ok) throw await this.toError(res)
    return (await res.json()) as T
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await this.fetchImpl(this.url(path), {
      method: 'POST',
      headers: this.headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      redirect: 'error'
    })
    if (!res.ok) throw await this.toError(res)
    return (await res.json()) as T
  }

  /** Checks the connection and the API key. */
  async connect(): Promise<ConnectionInfo> {
    let version: Json
    try {
      version = await this.get<Json>('/server/version')
    } catch (e) {
      if (e instanceof ImmichError) throw e
      throw new ImmichError(t('err.unreachable', { detail: (e as Error).message }), 0)
    }
    const major = Number(version.major)
    const serverVersion = `${version.major}.${version.minor}.${version.patch}`
    const versionWarning =
      major === SUPPORTED_MAJOR
        ? null
        : t('warn.version', { version: serverVersion, supported: `${SUPPORTED_MAJOR}.x` })

    // /server/version needs no authentication, so the key is checked separately.
    let userName: string | null = null
    let userEmail: string | null = null
    try {
      const me = await this.get<Json>('/users/me')
      this.userId = (me.id as string) ?? null
      userName = (me.name as string) ?? null
      userEmail = (me.email as string) ?? null
    } catch (e) {
      const err = e as ImmichError
      if (err.status === 401) throw err
      // 403: the key lacks user.read. Check the key with the timeline instead.
      await this.timeBuckets({})
    }
    return { serverVersion, userName, userEmail, versionWarning }
  }

  private filterQuery(filter: TimelineFilter): Record<string, string | boolean | undefined> {
    const q: Record<string, string | boolean | undefined> = {
      albumId: filter.albumId,
      personId: filter.personId
    }
    // The main timeline shows only timeline assets (no archived or locked ones).
    if (!filter.albumId && !filter.personId) q.visibility = 'timeline'
    if (this.bucketSizeParam) q.size = 'MONTH'
    return q
  }

  async timeBuckets(filter: TimelineFilter): Promise<TimeBucket[]> {
    try {
      const rows = await this.get<{ timeBucket: string; count: number }[]>('/timeline/buckets', this.filterQuery(filter))
      return rows.map((r) => ({ timeBucket: r.timeBucket, count: r.count }))
    } catch (e) {
      // Older versions require the size parameter; retry once with it.
      if ((e as ImmichError).status === 400 && this.bucketSizeParam === null) {
        this.bucketSizeParam = true
        return this.timeBuckets(filter)
      }
      throw e
    }
  }

  async timeBucket(timeBucket: string, filter: TimelineFilter): Promise<Asset[]> {
    const body = await this.get<unknown>('/timeline/bucket', { ...this.filterQuery(filter), timeBucket })
    return parseBucketAssets(body)
  }

  /** All assets matching the filter (e.g. a whole album into the basket). */
  async allTimelineAssets(filter: TimelineFilter): Promise<Asset[]> {
    const buckets = await this.timeBuckets(filter)
    const all: Asset[] = []
    for (const b of buckets) all.push(...(await this.timeBucket(b.timeBucket, filter)))
    return all
  }

  /**
   * Own albums and albums other users have shared with you. Immich 3.x returns both from
   * GET /albums; the owner is the album user with role "owner" (the first in albumUsers).
   */
  async albums(): Promise<Album[]> {
    if (!this.userId) {
      const me = await this.get<Json>('/users/me').catch(() => null)
      this.userId = (me?.id as string) ?? null
    }
    const list = await this.get<Json[]>('/albums')
    const byId = new Map<string, Album>()
    for (const a of list) {
      const users = Array.isArray(a.albumUsers) ? (a.albumUsers as { user?: Json; role?: string }[]) : []
      const ownerEntry = users.find((u) => u.role === 'owner') ?? users[0]
      // Older servers also had owner/ownerId on the album itself.
      const owner = (ownerEntry?.user ?? (a.owner as Json | undefined)) as Json | undefined
      const ownerId = (owner?.id as string | undefined) ?? (a.ownerId as string | undefined) ?? null
      const sharedWithMe = Boolean(this.userId && ownerId && ownerId !== this.userId)
      byId.set(String(a.id), {
        id: String(a.id),
        albumName: String(a.albumName ?? ''),
        assetCount: Number(a.assetCount ?? 0),
        albumThumbnailAssetId: (a.albumThumbnailAssetId as string | null) ?? null,
        shared: Boolean(a.shared) || sharedWithMe,
        sharedWithMe,
        ownerName: sharedWithMe ? ((owner?.name as string) ?? null) : null,
        startDate: (a.startDate as string | null) ?? null,
        endDate: (a.endDate as string | null) ?? null
      })
    }
    return [...byId.values()].sort((x, y) => (y.endDate ?? '').localeCompare(x.endDate ?? ''))
  }

  async people(): Promise<Person[]> {
    const people: Person[] = []
    for (let page = 1; page < 100; page++) {
      const res = await this.get<{ people: Json[]; hasNextPage?: boolean }>('/people', {
        withHidden: false,
        page,
        size: 500
      })
      for (const p of res.people) {
        const name = String(p.name ?? '').trim()
        if (name && !p.isHidden) people.push({ id: String(p.id), name })
      }
      if (!res.hasNextPage) break
    }
    return people
  }

  async cities(): Promise<City[]> {
    const rows = await this.get<Json[]>('/search/cities')
    const out: City[] = []
    for (const a of rows) {
      const exif = (a.exifInfo as Json | undefined) ?? {}
      const city = exif.city as string | undefined
      if (city) out.push({ city, country: (exif.country as string) ?? null, assetId: String(a.id) })
    }
    return out.sort((x, y) => x.city.localeCompare(y.city, 'fi'))
  }

  /** All photos taken in a city, via the search API, newest first. */
  async cityAssets(city: string): Promise<Asset[]> {
    const out: Asset[] = []
    let page: number | null = 1
    while (page !== null && page < 200) {
      const res: { assets: { items: Json[]; nextPage: string | null } } = await this.post('/search/metadata', {
        city,
        type: 'IMAGE',
        page,
        size: 500,
        order: 'desc'
      })
      for (const a of res.assets.items) {
        const local = String(a.localDateTime ?? a.fileCreatedAt ?? '')
        const w = Number((a.exifInfo as Json | undefined)?.exifImageWidth ?? a.width ?? 0)
        const h = Number((a.exifInfo as Json | undefined)?.exifImageHeight ?? a.height ?? 0)
        out.push({ id: String(a.id), day: local.slice(0, 10), ratio: w && h ? w / h : 1, city })
      }
      page = res.assets.nextPage ? Number(res.assets.nextPage) : null
    }
    return out
  }

  async assetDetails(id: string): Promise<AssetDetails> {
    const a = await this.get<Json>(`/assets/${encodeURIComponent(id)}`)
    const exif = (a.exifInfo as Json | undefined) ?? {}
    return {
      id: String(a.id),
      originalFileName: String(a.originalFileName ?? `${id}.jpg`),
      fileCreatedAt: String(a.fileCreatedAt ?? ''),
      localDateTime: (a.localDateTime as string) ?? undefined,
      city: (exif.city as string) ?? null,
      country: (exif.country as string) ?? null,
      width: (exif.exifImageWidth as number) ?? (a.width as number) ?? null,
      height: (exif.exifImageHeight as number) ?? (a.height as number) ?? null,
      mimeType: (a.originalMimeType as string) ?? null,
      orientation: parseOrientation(exif.orientation)
    }
  }
}
