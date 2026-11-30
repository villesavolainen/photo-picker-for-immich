import { useState } from 'react'
import { useApp } from '../context'
import { errorText } from '../util'
import { t } from '../../../shared/i18n'

/** "Add all to basket" button that fetches the ids only when clicked. */
export function AddAllButton({ label, load }: { label: string; load(): Promise<string[]> }): React.JSX.Element {
  const { addToBasket, toast } = useApp()
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="btn primary"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await addToBasket(await load())
        } catch (e) {
          toast(errorText(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      {busy ? t('common.loading') : label}
    </button>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange(v: string): void; placeholder: string }): React.JSX.Element {
  return (
    <input
      className="search"
      type="search"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
