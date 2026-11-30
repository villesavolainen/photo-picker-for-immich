import { dateLocale } from '../../shared/i18n'
import type { Asset } from '../../shared/types'

export const thumbUrl = (id: string): string => `immich://thumb/${id}`
export const previewUrl = (id: string): string => `immich://preview/${id}`
export const personUrl = (id: string): string => `immich://person/${id}`

let platform = 'win32'
let version = ''
export function setPlatform(p: string): void {
  platform = p
}
/** Whether the app runs on macOS. */
export function isMac(): boolean {
  return platform === 'darwin'
}
export function setAppVersion(v: string): void {
  version = v
}
export function appVersion(): string {
  return version
}

/** Timestamp (ms) in short form, e.g. "30/11/2026, 09:51". */
export function dateTimeLabel(ms: number): string {
  return new Intl.DateTimeFormat(dateLocale(), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(ms))
}

/** The mini basket shortcut, formatted for display. */
export function miniShortcutLabel(): string {
  return platform === 'darwin' ? '⇧⌘M' : 'Ctrl+M'
}

// Formatters are created on first use because the language is set at startup.
const formatters = new Map<string, Intl.DateTimeFormat>()
function fmt(kind: 'month' | 'day' | 'full'): Intl.DateTimeFormat {
  const key = `${dateLocale()}|${kind}`
  let f = formatters.get(key)
  if (!f) {
    const opts: Intl.DateTimeFormatOptions =
      kind === 'month'
        ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
        : kind === 'day'
          ? { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }
          : { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' }
    f = new Intl.DateTimeFormat(dateLocale(), opts)
    formatters.set(key, f)
  }
  return f
}

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** "2024-05-01" or an ISO time → "Toukokuu 2024" / "May 2024". */
export function monthLabel(timeBucket: string): string {
  const d = new Date(`${timeBucket.slice(0, 7)}-01T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? timeBucket : capitalize(fmt('month').format(d))
}

/** "2024-05-12" → "su 12.5.2024" / "Sun, 12/05/2024". */
export function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? day : capitalize(fmt('day').format(d))
}

/** Date taken. localDateTime is local time without a zone, so it is formatted as UTC. */
export function fullDateLabel(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : fmt('full').format(d)
}

export interface DayGroup {
  day: string
  assets: Asset[]
}

/** Groups by day, keeping the order. */
export function groupByDay(assets: Asset[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const a of assets) {
    const last = groups.at(-1)
    if (last && last.day === a.day) last.assets.push(a)
    else groups.push({ day: a.day, assets: [a] })
  }
  return groups
}

/** Groups by month (key YYYY-MM). */
export function groupByMonth(assets: Asset[]): { month: string; assets: Asset[] }[] {
  const out: { month: string; assets: Asset[] }[] = []
  for (const a of assets) {
    const m = a.day.slice(0, 7)
    const last = out.at(-1)
    if (last && last.month === m) last.assets.push(a)
    else out.push({ month: m, assets: [a] })
  }
  return out
}

export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  // IPC adds a technical prefix to the message.
  return msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
