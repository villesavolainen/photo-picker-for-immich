import { useEffect, useState } from 'react'
import { t } from '../../shared/i18n'
import type { BasketSort } from '../../shared/types'

const KEY = 'basketSort'
const MODES: BasketSort[] = ['added-asc', 'added-desc', 'taken-asc', 'taken-desc']

function read(): BasketSort {
  try {
    const v = localStorage.getItem(KEY)
    return MODES.includes(v as BasketSort) ? (v as BasketSort) : 'added-asc'
  } catch {
    return 'added-asc'
  }
}

/**
 * Basket sort order. Stored in localStorage, which the main window and the mini basket share;
 * the storage event updates the other window when the order changes.
 */
export function useBasketSort(): [BasketSort, (mode: BasketSort) => void] {
  const [mode, setMode] = useState<BasketSort>(read)

  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === KEY) setMode(read())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = (next: BasketSort): void => {
    setMode(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* storage unavailable: the order applies to this window only */
    }
  }
  return [mode, update]
}

export function SortSelect({
  value,
  onChange,
  className
}: {
  value: BasketSort
  onChange(mode: BasketSort): void
  className?: string
}): React.JSX.Element {
  return (
    <select
      className={`sort-select${className ? ` ${className}` : ''}`}
      value={value}
      aria-label={t('sort.label')}
      title={t('sort.label')}
      onChange={(e) => onChange(e.target.value as BasketSort)}
    >
      <option value="added-asc">{t('sort.addedAsc')}</option>
      <option value="added-desc">{t('sort.addedDesc')}</option>
      <option value="taken-asc">{t('sort.takenAsc')}</option>
      <option value="taken-desc">{t('sort.takenDesc')}</option>
    </select>
  )
}
