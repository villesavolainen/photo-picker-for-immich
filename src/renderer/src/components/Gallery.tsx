import { memo, useCallback, useEffect, useRef, type ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import type { Asset } from '../../../shared/types'
import { useApp, type Selection } from '../context'
import { dayLabel, groupByDay, thumbUrl } from '../util'

export const DRAG_MIME = 'application/x-immich-ids'

interface ThumbProps {
  asset: Asset
  selected: boolean
  inBasket: boolean
  onClick(id: string, e: React.MouseEvent): void
  onOpen(id: string): void
  onDragIds(id: string): string[]
}

const Thumb = memo(function Thumb({ asset, selected, inBasket, onClick, onOpen, onDragIds }: ThumbProps) {
  return (
    <button
      type="button"
      className={`thumb${selected ? ' is-selected' : ''}`}
      onClick={(e) => onClick(asset.id, e)}
      onDoubleClick={() => onOpen(asset.id)}
      draggable
      onDragStart={(e) => {
        // Drag from the gallery into the basket (within the app).
        e.dataTransfer.setData(DRAG_MIME, JSON.stringify(onDragIds(asset.id)))
        e.dataTransfer.effectAllowed = 'copy'
      }}
      title={dayLabel(asset.day)}
    >
      <img src={thumbUrl(asset.id)} loading="lazy" decoding="async" alt="" draggable={false} />
      {inBasket && <span className="thumb-badge">{t('thumb.inBasket')}</span>}
      <span className="thumb-check" aria-hidden="true" />
    </button>
  )
})

interface DayGridProps {
  assets: Asset[]
  selection: Selection
  order: string[]
}

/** Photos grouped by day. */
export function DayGrid({ assets, selection, order }: DayGridProps): React.JSX.Element {
  const { inBasket, openPreview } = useApp()
  const sel = selection.selected
  const selRef = useRef(sel)
  selRef.current = sel
  const orderRef = useRef(order)
  orderRef.current = order
  const dragIds = useCallback((id: string): string[] => (selRef.current.has(id) ? [...selRef.current] : [id]), [])
  const open = useCallback(
    (id: string): void => openPreview(orderRef.current, Math.max(0, orderRef.current.indexOf(id))),
    [openPreview]
  )
  return (
    <>
      {groupByDay(assets).map((g) => {
        const ids = g.assets.map((a) => a.id)
        const all = ids.every((id) => sel.has(id))
        return (
          <div className="day" key={g.day}>
            <div className="day-head">
              <span className="day-label">{dayLabel(g.day)}</span>
              <button type="button" className="link-btn" onClick={() => selection.toggleGroup(ids)}>
                {all ? t('day.deselect') : t('day.select', { n: g.assets.length })}
              </button>
            </div>
            <div className="grid">
              {g.assets.map((a) => (
                <Thumb
                  key={a.id}
                  asset={a}
                  selected={sel.has(a.id)}
                  inBasket={inBasket.has(a.id)}
                  onClick={selection.click}
                  onOpen={open}
                  onDragIds={dragIds}
                />
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}

interface MonthSectionProps {
  id: string
  label: string
  count: number
  assets: Asset[] | null
  error?: string | null
  selection: Selection
  order: string[]
  thumbSize: number
  onVisible?(): void
  onSelectMonth(): void
  sectionRef?(el: HTMLElement | null): void
}

/** One month. Photos load only when the section comes near the visible area. */
export function MonthSection(props: MonthSectionProps): React.JSX.Element {
  const ref = useRef<HTMLElement | null>(null)
  const { assets, onVisible } = props

  useEffect(() => {
    if (assets || !onVisible || !ref.current) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onVisible()
      },
      { rootMargin: '1200px 0px' }
    )
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [assets, onVisible])

  const allSelected = assets !== null && assets.length > 0 && assets.every((a) => props.selection.selected.has(a.id))
  // Estimated height for a month not loaded yet, so the scrollbar stays sensible.
  const estCols = Math.max(1, Math.floor(900 / (props.thumbSize + 4)))
  const estHeight = Math.ceil(props.count / estCols) * (props.thumbSize + 4) + Math.ceil(props.count / 12) * 36

  return (
    <section
      className="month"
      data-month={props.id}
      ref={(el) => {
        ref.current = el
        props.sectionRef?.(el)
      }}
    >
      <header className="month-head">
        <h2>{props.label}</h2>
        <span className="muted">{t('photos', { n: props.count })}</span>
        <button type="button" className="link-btn" onClick={props.onSelectMonth}>
          {allSelected ? t('month.deselect') : t('month.select')}
        </button>
      </header>
      {props.error ? (
        <div className="month-error">{props.error}</div>
      ) : assets ? (
        <DayGrid assets={assets} selection={props.selection} order={props.order} />
      ) : (
        <div className="month-placeholder" style={{ height: estHeight }} />
      )}
    </section>
  )
}

interface ToolbarProps {
  title: ReactNode
  subtitle?: ReactNode
  onBack?(): void
  selection: Selection
  actions?: ReactNode
}

/** View toolbar: title, selection state and actions. */
export function Toolbar({ title, subtitle, onBack, selection, actions }: ToolbarProps): React.JSX.Element {
  const { addToBasket } = useApp()
  const n = selection.selected.size
  return (
    <div className="toolbar">
      {onBack && (
        <button type="button" className="btn ghost" onClick={onBack}>
          ← {t('toolbar.back')}
        </button>
      )}
      <div className="toolbar-title">
        <h1>{title}</h1>
        {subtitle && <div className="muted small">{subtitle}</div>}
      </div>
      <div className="toolbar-actions">
        {n > 0 ? (
          <>
            <span className="sel-count">{t('toolbar.selected', { n })}</span>
            <button type="button" className="btn ghost" onClick={selection.clear}>
              {t('toolbar.clearSelection')}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={async () => {
                await addToBasket([...selection.selected])
                selection.clear()
              }}
            >
              {t('action.addToBasket')}
            </button>
          </>
        ) : (
          actions
        )}
      </div>
    </div>
  )
}

/** Esc clears the selection; Ctrl+A selects all loaded photos. */
export function useSelectionKeys(selection: Selection, order: string[]): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      if (document.querySelector('.preview, .modal')) return
      if (e.key === 'Escape') selection.clear()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        selection.set(order)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selection, order])
}
