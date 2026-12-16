import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { t } from '../../shared/i18n'
import type { BasketItem } from '../../shared/types'
import { errorText } from './util'

interface PreviewState {
  ids: string[]
  index: number
}

interface AppState {
  basket: BasketItem[]
  inBasket: Set<string>
  addToBasket(ids: string[]): Promise<void>
  toast(message: string): void
  toasts: { id: number; message: string }[]
  preview: PreviewState | null
  openPreview(ids: string[], index: number): void
  closePreview(): void
  setPreviewIndex(index: number): void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [basket, setBasket] = useState<BasketItem[]>([])
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([])
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const nextToast = useRef(1)

  useEffect(() => {
    window.api.basketList().then(setBasket)
    return window.api.onBasketChanged(setBasket)
  }, [])

  const toast = useCallback((message: string) => {
    const id = nextToast.current++
    setToasts((list) => [...list, { id, message }])
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4500)
  }, [])

  const addToBasket = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return
      try {
        const added = await window.api.basketAdd(ids)
        const dup = ids.length - added
        toast(
          added
            ? `${t('toast.added', { n: added })}${dup ? t('toast.addedDup', { n: dup }) : ''}`
            : t('toast.allInBasket')
        )
      } catch (e) {
        toast(errorText(e))
      }
    },
    [toast]
  )

  const inBasket = useMemo(() => new Set(basket.map((b) => b.id)), [basket])
  const openPreview = useCallback((ids: string[], index: number) => setPreview({ ids, index }), [])
  const closePreview = useCallback(() => setPreview(null), [])
  const setPreviewIndex = useCallback((index: number) => setPreview((p) => (p ? { ...p, index } : p)), [])

  const value: AppState = {
    basket,
    inBasket,
    addToBasket,
    toast,
    toasts,
    preview,
    openPreview,
    closePreview,
    setPreviewIndex
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('AppProvider puuttuu')
  return v
}

interface RefreshState {
  /** Incremented by the refresh button. Views reload their data in place when it changes. */
  key: number
  /** Registers a running reload, so the refresh button can show progress. */
  track(p: Promise<unknown>): void
}

export const RefreshContext = createContext<RefreshState>({ key: 0, track: () => undefined })

export function useRefresh(): RefreshState {
  return useContext(RefreshContext)
}

/**
 * Calls `reload` whenever the refresh key changes (not on mount: the view's own first load
 * handles that). Errors are shown as a toast and the view keeps the data it already has.
 */
export function useOnRefresh(reload: (alive: () => boolean) => Promise<void>): void {
  const { key, track } = useRefresh()
  const { toast } = useApp()
  const seen = useRef(key)
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    if (seen.current === key) return
    seen.current = key
    let alive = true
    track(
      reloadRef.current(() => alive).catch((e) => {
        if (alive) toast(t('refresh.failed', { error: errorText(e) }))
      })
    )
    return () => {
      alive = false
    }
  }, [key, track, toast])
}

export interface Selection {
  selected: Set<string>
  /** Click: select; Ctrl adds/removes; Shift selects a range. */
  click(id: string, e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): void
  /** Selects a group; if all are already selected, deselects them. */
  toggleGroup(ids: string[]): void
  clear(): void
  set(ids: string[]): void
}

/** Selection logic for one view. `order` lists the view's photos in display order. */
export function useSelection(order: string[]): Selection {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const anchor = useRef<string | null>(null)
  const orderRef = useRef(order)
  orderRef.current = order

  // Stable function so thumbnails don't re-render on every selection change.
  const click = useCallback<Selection['click']>((id, e) => {
    const order = orderRef.current
    if (e.shiftKey && anchor.current) {
      const a = order.indexOf(anchor.current)
      const b = order.indexOf(id)
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a < b ? [a, b] : [b, a]
        setSelected((s) => {
          const next = e.ctrlKey || e.metaKey ? new Set(s) : new Set<string>()
          for (const x of order.slice(lo, hi + 1)) next.add(x)
          return next
        })
        return
      }
    }
    anchor.current = id
    if (e.ctrlKey || e.metaKey) {
      setSelected((s) => {
        const next = new Set(s)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })
    } else {
      setSelected((s) => (s.size === 1 && s.has(id) ? new Set() : new Set([id])))
    }
  }, [])

  const toggleGroup = (ids: string[]): void => {
    setSelected((s) => {
      const next = new Set(s)
      const all = ids.every((x) => next.has(x))
      for (const x of ids) {
        if (all) next.delete(x)
        else next.add(x)
      }
      return next
    })
  }

  return {
    selected,
    click,
    toggleGroup,
    clear: () => setSelected(new Set()),
    set: (ids) => setSelected(new Set(ids))
  }
}
