import { useEffect, useRef, useState } from 'react'
import { t } from '../../../shared/i18n'
import type { BasketItem } from '../../../shared/types'

/**
 * Question shown in the basket (never as a popup) when RAW photos wait for a choice: convert
 * them to JPG or keep the RAW files. "Remember my choice" saves the answer as the setting, which
 * can be changed later in Settings.
 */
export function RawPrompt({ items, compact = false }: { items: BasketItem[]; compact?: boolean }): React.JSX.Element | null {
  const [remember, setRemember] = useState(true)
  const waiting = items.filter((i) => i.status === 'choice')
  if (!waiting.length) return null
  const formats = [...new Set(waiting.map((i) => i.raw ?? 'RAW'))].join(', ')
  const choose = (convert: boolean): void => void window.api.basketChooseRaw(convert, remember)
  return (
    <div className={`raw-prompt${compact ? ' is-compact' : ''}`} role="alert">
      <strong>{t('raw.promptTitle', { n: waiting.length, formats })}</strong>
      <p>{t('raw.promptText')}</p>
      <div className="raw-prompt-actions">
        <button type="button" className="btn primary" onClick={() => choose(true)}>
          {t('raw.convert')}
        </button>
        <button type="button" className="btn ghost" onClick={() => choose(false)}>
          {t('raw.keep')}
        </button>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        {t('raw.remember')}
      </label>
      <p className="raw-prompt-hint">{t('raw.settingHint')}</p>
    </div>
  )
}

/**
 * Calls `notify` with a message when RAW photos have been converted to JPG, batched so a group
 * gives one message. Photos converted before the window opened are not announced.
 */
export function useConversionNotice(items: BasketItem[], notify: (message: string) => void): void {
  const seen = useRef<Set<string> | null>(null)
  const pending = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notifyRef = useRef(notify)
  notifyRef.current = notify

  useEffect(() => {
    const done = items.filter((i) => i.status === 'ready' && i.converted).map((i) => i.id)
    if (!seen.current) {
      // The first list comes from disk: those were converted earlier.
      if (items.length || done.length) seen.current = new Set(done)
      return
    }
    for (const id of done) {
      if (seen.current.has(id)) continue
      seen.current.add(id)
      pending.current++
    }
    if (pending.current && !timer.current) {
      timer.current = setTimeout(() => {
        notifyRef.current(`${t('raw.convertedToast', { n: pending.current })} ${t('raw.settingHint')}`)
        pending.current = 0
        timer.current = null
      }, 800)
    }
  }, [items])

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
}

/** Small format label on a basket tile: "NEF → JPG" for a converted photo, "NEF" for a kept RAW. */
export function FormatBadge({ item, className }: { item: BasketItem; className: string }): React.JSX.Element | null {
  if (!item.raw) return null
  if (item.status === 'choice') return <span className={`${className} is-ask`}>{item.raw}?</span>
  if (item.status !== 'ready') return null
  return (
    <span className={className} title={item.converted ? t('raw.badgeConverted', { format: item.raw }) : t('raw.badgeKept', { format: item.raw })}>
      {item.converted ? `${item.raw} → JPG` : item.raw}
    </span>
  )
}
