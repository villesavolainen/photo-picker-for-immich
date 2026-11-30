import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../../shared/i18n'
import { sortBasket, type BasketItem } from '../../shared/types'
import { SortSelect, useBasketSort } from './basketSort'
import { FormatBadge, RawPrompt, useConversionNotice } from './components/RawPrompt'
import { isMac, miniShortcutLabel, thumbUrl } from './util'

/**
 * Mini basket: a narrow strip that stays on top of other windows. Ready photos are dragged from
 * here straight into the target app. Dragged photos are dimmed to show which ones are used.
 * A double-click anywhere (except on controls) returns to the full view.
 */
export function MiniBasket(): React.JSX.Element {
  const [items, setItems] = useState<BasketItem[]>([])
  const [hideUsed, setHideUsed] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [sort, setSort] = useBasketSort()

  useEffect(() => {
    window.api.basketList().then(setItems)
    return window.api.onBasketChanged(setItems)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  useConversionNotice(items, setNotice)

  const ordered = useMemo(() => sortBasket(items, sort), [items, sort])
  const used = ordered.filter((i) => i.draggedAt).length
  const unusedReady = ordered.filter((i) => i.status === 'ready' && !i.draggedAt)
  const loading = ordered.filter((i) => i.status === 'queued' || i.status === 'downloading').length
  const shown = hideUsed ? ordered.filter((i) => !i.draggedAt) : ordered
  const shortcut = miniShortcutLabel()

  const drag = (e: React.DragEvent, ids: string[]): void => {
    e.preventDefault()
    const res = window.api.startDrag(ids)
    if (res.dragged === 0) setNotice(t('mini.stillLoading'))
    else if (res.skipped > 0) setNotice(t('mini.skipped', { n: res.skipped }))
  }

  // macOS: the page moves the window itself, so a double-click on the header still reaches it.
  const dragging = useRef(false)
  const headerDrag = {
    onPointerDown: (e: React.PointerEvent): void => {
      if (e.button !== 0) return
      dragging.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      window.api.miniDrag('start', e.screenX, e.screenY)
    },
    onPointerMove: (e: React.PointerEvent): void => {
      if (dragging.current) window.api.miniDrag('move', e.screenX, e.screenY)
    },
    onPointerUp: (e: React.PointerEvent): void => {
      if (!dragging.current) return
      dragging.current = false
      e.currentTarget.releasePointerCapture(e.pointerId)
      window.api.miniDrag('end')
    }
  }

  const onDoubleClick = (e: React.MouseEvent): void => {
    // Controls have their own actions; elsewhere a double-click returns to the full view.
    if ((e.target as HTMLElement).closest('button, input, select, label')) return
    void window.api.closeMini()
  }

  return (
    <div className="mini" onDoubleClick={onDoubleClick}>
      <button
        type="button"
        className="mini-back"
        title={t('mini.back', { key: shortcut })}
        onClick={() => window.api.closeMini()}
      >
        <span className="mini-back-main">
          <span aria-hidden="true">⤢</span> {t('mini.backButton')}
        </span>
        <span className="mini-back-hint">
          {shortcut} {t('mini.backHint')}
        </span>
      </button>

      <header className={`mini-head${isMac() ? ' is-js-drag' : ''}`} {...(isMac() ? headerDrag : {})}>
        <strong>{t('basket.title')}</strong>
        <span className="small muted">
          {ordered.length === 0
            ? t('basket.empty')
            : t('mini.usedCount', { used, total: ordered.length }) + (loading ? t('basket.loading', { n: loading }) : '')}
        </span>
      </header>

      {ordered.length > 1 && <SortSelect value={sort} onChange={setSort} className="mini-sort" />}

      <RawPrompt items={ordered} compact />

      {unusedReady.length > 1 && (
        <div
          className="mini-all"
          draggable
          onDragStart={(e) => drag(e, unusedReady.map((i) => i.id))}
          title={t('mini.dragUnusedTitle')}
        >
          {t('mini.dragUnused', { n: unusedReady.length })}
        </div>
      )}

      <div className="mini-list">
        {ordered.length === 0 ? (
          <p className="mini-empty">{t('mini.empty')}</p>
        ) : shown.length === 0 ? (
          <p className="mini-empty">{t('mini.allUsed')}</p>
        ) : (
          <div className="mini-grid">
            {shown.map((item) => (
              <MiniTile key={item.id} item={item} onDragStart={(e) => drag(e, [item.id])} />
            ))}
          </div>
        )}
      </div>

      {notice && <div className="mini-notice">{notice}</div>}

      {used > 0 && (
        <footer className="mini-foot">
          <label className="mini-check">
            <input type="checkbox" checked={hideUsed} onChange={(e) => setHideUsed(e.target.checked)} />
            {t('mini.hideUsed')}
          </label>
          <button type="button" className="link-btn" onClick={() => window.api.basketResetDragged()}>
            {t('mini.resetMarks')}
          </button>
        </footer>
      )}
    </div>
  )
}

function MiniTile({ item, onDragStart }: { item: BasketItem; onDragStart(e: React.DragEvent): void }): React.JSX.Element {
  const isReady = item.status === 'ready'
  return (
    <div
      className={`mtile status-${item.status}${item.draggedAt ? ' is-used' : ''}`}
      draggable={isReady}
      onDragStart={onDragStart}
      title={item.draggedAt ? `${item.fileName ?? ''} · ${t('tile.used')}` : (item.error ?? item.fileName ?? '')}
    >
      <img src={thumbUrl(item.id)} loading="lazy" alt="" draggable={false} />
      {item.status === 'downloading' && (
        <div className="btile-progress">
          <div style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </div>
      )}
      {item.status === 'queued' && <span className="btile-state">{t('tile.queued')}</span>}
      {item.status === 'error' && <span className="btile-state err">{t('tile.error')}</span>}
      <FormatBadge item={item} className="mtile-format" />
      {item.draggedAt && (
        <button
          type="button"
          className="mtile-used"
          title={t('tile.markUnused')}
          onClick={() => window.api.basketResetDragged([item.id])}
        >
          {t('tile.used')}
        </button>
      )}
    </div>
  )
}
