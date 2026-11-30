import { useMemo, useRef, useState } from 'react'
import { t } from '../../../shared/i18n'
import { sortBasket, type BasketItem } from '../../../shared/types'
import { SortSelect, useBasketSort } from '../basketSort'
import { FormatBadge, RawPrompt, useConversionNotice } from './RawPrompt'
import { useApp } from '../context'
import { miniShortcutLabel, thumbUrl } from '../util'
import { DRAG_MIME } from './Gallery'

/** Mini basket icon: a large window with a narrow strip at its edge. */
export function MiniIcon({ size = 22 }: { size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="15" y="6.5" width="4.5" height="11" rx="1" fill="currentColor" />
    </svg>
  )
}

/** The photo basket on the right. Photos are dragged from here into another app. */
export function BasketPanel(): React.JSX.Element {
  const { basket, addToBasket, toast } = useApp()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [dropActive, setDropActive] = useState(false)
  const anchor = useRef<string | null>(null)
  const [sort, setSort] = useBasketSort()
  useConversionNotice(basket, toast)

  const ordered = useMemo(() => sortBasket(basket, sort), [basket, sort])
  const ready = ordered.filter((i) => i.status === 'ready').length
  const loading = ordered.filter((i) => i.status === 'queued' || i.status === 'downloading').length
  const failed = ordered.filter((i) => i.status === 'error')
  const liveSelected = new Set([...selected].filter((id) => basket.some((b) => b.id === id)))
  const shortcut = miniShortcutLabel()

  const click = (id: string, e: React.MouseEvent): void => {
    const ids = ordered.map((i) => i.id)
    if (e.shiftKey && anchor.current) {
      const a = ids.indexOf(anchor.current)
      const b = ids.indexOf(id)
      const [lo, hi] = a < b ? [a, b] : [b, a]
      setSelected(new Set(ids.slice(lo, hi + 1)))
      return
    }
    anchor.current = id
    setSelected((s) => {
      const next = e.ctrlKey || e.metaKey ? new Set(s) : new Set<string>()
      if (s.has(id) && (e.ctrlKey || e.metaKey || s.size === 1)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  /** Starts the OS drag: the files go to the target app. */
  const startDrag = (e: React.DragEvent, ids: string[]): void => {
    e.preventDefault()
    const res = window.api.startDrag(ids)
    if (res.dragged === 0) {
      toast(ids.length ? t('drag.stillLoading') : t('drag.basketEmpty'))
    } else if (res.skipped > 0) {
      toast(t('drag.skipped', { n: res.skipped }))
    }
  }

  // Dragged photos are always passed in the basket's display order.
  const selectedInOrder = ordered.filter((i) => liveSelected.has(i.id)).map((i) => i.id)
  const dragIdsFor = (id: string): string[] => (liveSelected.has(id) ? selectedInOrder : [id])
  const allOrSelected = liveSelected.size ? selectedInOrder : ordered.map((i) => i.id)

  return (
    <aside
      className={`basket${dropActive ? ' is-drop' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_MIME)) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          setDropActive(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropActive(false)
      }}
      onDrop={(e) => {
        setDropActive(false)
        const raw = e.dataTransfer.getData(DRAG_MIME)
        if (raw) {
          e.preventDefault()
          try {
            const parsed: unknown = JSON.parse(raw)
            if (Array.isArray(parsed)) void addToBasket(parsed.filter((x): x is string => typeof x === 'string'))
          } catch {
            /* malformed drag data: ignore it */
          }
        }
      }}
    >
      <button
        type="button"
        className="mini-launch"
        title={t('mini.openTitle', { key: shortcut })}
        onClick={() => window.api.openMini()}
      >
        <MiniIcon />
        <span className="mini-launch-text">
          <strong>{t('mini.open')}</strong>
          <span>{t('mini.openHint')}</span>
        </span>
        <kbd>{shortcut}</kbd>
      </button>

      <div className="basket-head">
        <h2>{t('basket.title')}</h2>
        <div className="muted small">
          {ordered.length === 0
            ? t('basket.empty')
            : t('basket.status', { photos: t('photos', { n: ordered.length }), ready }) +
              (loading ? t('basket.loading', { n: loading }) : '')}
        </div>
        {ordered.length > 1 && <SortSelect value={sort} onChange={setSort} />}
      </div>

      {ordered.length > 0 && (
        <div
          className={`drag-all${ready ? '' : ' is-disabled'}`}
          draggable={ready > 0}
          onDragStart={(e) => startDrag(e, allOrSelected)}
          title={t('basket.dragTitle')}
        >
          <strong>
            {liveSelected.size ? t('basket.dragSelected', { n: liveSelected.size }) : t('basket.dragAllReady', { n: ready })}
          </strong>
          <span className="small">{t('basket.dragHint')}</span>
        </div>
      )}

      <RawPrompt items={ordered} />

      {failed.length > 0 && (
        <div className="basket-warn">
          {t('basket.failed', { n: failed.length })}{' '}
          <button type="button" className="link-btn" onClick={() => window.api.basketRetry(failed.map((f) => f.id))}>
            {t('basket.retry')}
          </button>
        </div>
      )}

      <div className="basket-list">
        {ordered.length === 0 ? (
          <div className="basket-empty">
            {t('basket.emptyHelp1')} <em>{t('action.addToBasket')}</em>
            {t('basket.emptyHelp2')}
          </div>
        ) : (
          <div className="basket-grid">
            {ordered.map((item) => (
              <BasketTile
                key={item.id}
                item={item}
                selected={liveSelected.has(item.id)}
                onClick={(e) => click(item.id, e)}
                onDragStart={(e) => startDrag(e, dragIdsFor(item.id))}
              />
            ))}
          </div>
        )}
      </div>

      <div className="basket-foot">
        {liveSelected.size > 0 ? (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              void window.api.basketRemove([...liveSelected])
              setSelected(new Set())
            }}
          >
            {t('basket.removeSelected')}
          </button>
        ) : (
          <button type="button" className="btn ghost" onClick={() => window.api.basketOpenFolder()}>
            {t('basket.openFolder')}
          </button>
        )}
        <button
          type="button"
          className="btn ghost"
          disabled={!ordered.length}
          onClick={async () => {
            const res = await window.api.basketClear()
            if (res) {
              setSelected(new Set())
              toast(res.deletedFiles ? t('toast.clearedFiles', { n: res.deletedFiles }) : t('toast.cleared'))
            }
          }}
        >
          {t('basket.clear')}
        </button>
      </div>
    </aside>
  )
}

function BasketTile({
  item,
  selected,
  onClick,
  onDragStart
}: {
  item: BasketItem
  selected: boolean
  onClick(e: React.MouseEvent): void
  onDragStart(e: React.DragEvent): void
}): React.JSX.Element {
  const isReady = item.status === 'ready'
  return (
    <div
      className={`btile status-${item.status}${selected ? ' is-selected' : ''}${item.draggedAt ? ' is-used' : ''}`}
      onClick={onClick}
      draggable={isReady}
      onDragStart={onDragStart}
      title={item.error ?? item.fileName ?? ''}
    >
      <img src={thumbUrl(item.id)} loading="lazy" alt="" draggable={false} />
      {item.status === 'downloading' && (
        <div className="btile-progress">
          <div style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </div>
      )}
      {item.status === 'queued' && <span className="btile-state">{t('tile.queued')}</span>}
      {item.status === 'error' && <span className="btile-state err">{t('tile.error')}</span>}
      <FormatBadge item={item} className="btile-state tile-format" />
      {isReady && <span className="btile-ok" aria-label={t('tile.ready')} />}
      {item.draggedAt && <span className="btile-usedmark">{t('tile.used')}</span>}
      <button
        type="button"
        className="btile-remove"
        aria-label={t('tile.remove')}
        title={t('tile.remove')}
        onClick={(e) => {
          e.stopPropagation()
          void window.api.basketRemove([item.id])
        }}
      >
        ×
      </button>
    </div>
  )
}
