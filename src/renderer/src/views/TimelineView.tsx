import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Asset, TimeBucket, TimelineFilter } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { MonthSection, Toolbar, useSelectionKeys } from '../components/Gallery'
import { useOnRefresh, useSelection } from '../context'
import { errorText, monthLabel } from '../util'

interface Props {
  filter: TimelineFilter
  title: ReactNode
  subtitle?: ReactNode
  onBack?(): void
  actions?: ReactNode
  thumbSize: number
}

type MonthState = Asset[] | 'loading' | { error: string }

/** Timeline-based view: the whole timeline, an album or a person. */
export function TimelineView({ filter, title, subtitle, onBack, actions, thumbSize }: Props): React.JSX.Element {
  const [buckets, setBuckets] = useState<TimeBucket[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [months, setMonths] = useState<Map<string, MonthState>>(new Map())
  const monthsRef = useRef(months)
  monthsRef.current = months
  const sectionEls = useRef(new Map<string, HTMLElement>())
  const scroller = useRef<HTMLDivElement | null>(null)
  const filterKey = `${filter.albumId ?? ''}|${filter.personId ?? ''}`

  useEffect(() => {
    let alive = true
    setBuckets(null)
    setMonths(new Map())
    setError(null)
    window.api
      .timeBuckets(filter)
      .then((b) => alive && setBuckets(b))
      .catch((e) => alive && setError(errorText(e)))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey])

  const bucketsRef = useRef(buckets)
  bucketsRef.current = buckets

  // Refresh in place: keep the scroll position and the months already shown. Months whose
  // photo count changed are fetched again before they are swapped in, so nothing jumps;
  // new months load when scrolled into view, like on first load.
  useOnRefresh(async (alive) => {
    const fresh = await window.api.timeBuckets(filter)
    if (!alive()) return
    const oldCount = new Map((bucketsRef.current ?? []).map((b) => [b.timeBucket, b.count]))
    const changed = fresh
      .filter((b) => Array.isArray(monthsRef.current.get(b.timeBucket)) && oldCount.get(b.timeBucket) !== b.count)
      .map((b) => b.timeBucket)
    const reloaded = await Promise.all(
      changed.map((k) => window.api.timeBucket(k, filter).then((a) => [k, a] as const, () => null))
    )
    if (!alive()) return
    const keep = new Set(fresh.map((b) => b.timeBucket))
    setMonths((m) => {
      const next = new Map<string, MonthState>()
      // Months that failed to reload are dropped, so they load again when visible.
      for (const [k, v] of m) if (keep.has(k) && Array.isArray(v) && !changed.includes(k)) next.set(k, v)
      for (const r of reloaded) if (r) next.set(r[0], r[1])
      return next
    })
    setBuckets(fresh)
    setError(null)
  })

  const loadMonth = useCallback(
    async (bucket: string): Promise<Asset[] | null> => {
      const cur = monthsRef.current.get(bucket)
      if (Array.isArray(cur)) return cur
      if (cur === 'loading') return null
      setMonths((m) => new Map(m).set(bucket, 'loading'))
      try {
        const assets = await window.api.timeBucket(bucket, filter)
        setMonths((m) => new Map(m).set(bucket, assets))
        return assets
      } catch (e) {
        setMonths((m) => new Map(m).set(bucket, { error: errorText(e) }))
        return null
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey]
  )

  // Display order for selection and preview: loaded months only.
  const order = useMemo(() => {
    const ids: string[] = []
    for (const b of buckets ?? []) {
      const m = months.get(b.timeBucket)
      if (Array.isArray(m)) for (const a of m) ids.push(a.id)
    }
    return ids
  }, [buckets, months])

  const selection = useSelection(order)
  useSelectionKeys(selection, order)

  const years = useMemo(() => {
    const out: { year: string; bucket: string }[] = []
    for (const b of buckets ?? []) {
      const y = b.timeBucket.slice(0, 4)
      if (out.at(-1)?.year !== y) out.push({ year: y, bucket: b.timeBucket })
    }
    return out
  }, [buckets])

  const total = useMemo(() => (buckets ?? []).reduce((n, b) => n + b.count, 0), [buckets])

  const content = error ? (
    <div className="empty">{t('view.loadFailed', { error })}</div>
  ) : !buckets ? (
    <div className="empty">{t('view.loadingPhotos')}</div>
  ) : buckets.length === 0 ? (
    <div className="empty">{t('view.noPhotos')}</div>
  ) : (
    buckets.map((b) => {
      const m = months.get(b.timeBucket)
      return (
        <MonthSection
          key={b.timeBucket}
          id={b.timeBucket}
          label={monthLabel(b.timeBucket)}
          count={b.count}
          assets={Array.isArray(m) ? m : null}
          error={m && typeof m === 'object' && !Array.isArray(m) ? m.error : null}
          selection={selection}
          order={order}
          thumbSize={thumbSize}
          onVisible={() => void loadMonth(b.timeBucket)}
          onSelectMonth={async () => {
            const assets = await loadMonth(b.timeBucket)
            if (assets) selection.toggleGroup(assets.map((a) => a.id))
          }}
          sectionRef={(el) => {
            if (el) sectionEls.current.set(b.timeBucket, el)
            else sectionEls.current.delete(b.timeBucket)
          }}
        />
      )
    })
  )

  return (
    <div className="view">
      <Toolbar
        title={title}
        subtitle={subtitle ?? (buckets ? t('photos', { n: total }) : undefined)}
        onBack={onBack}
        selection={selection}
        actions={actions}
      />
      <div className="view-body">
        <div className="scroller" ref={scroller}>
          {content}
        </div>
        {years.length > 1 && (
          <nav className="years" aria-label={t('years.label')}>
            {years.map((y) => (
              <button
                key={y.year}
                type="button"
                onClick={() => sectionEls.current.get(y.bucket)?.scrollIntoView({ block: 'start' })}
              >
                {y.year}
              </button>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}
