import { useEffect, useState } from 'react'
import type { AssetDetails } from '../../../shared/types'
import { useApp } from '../context'
import { t } from '../../../shared/i18n'
import { fullDateLabel, previewUrl } from '../util'

/** Large preview. Arrow keys browse, Esc closes. */
export function Preview(): React.JSX.Element | null {
  const { preview, closePreview, setPreviewIndex, addToBasket, inBasket } = useApp()
  const [details, setDetails] = useState<AssetDetails | null>(null)
  const id = preview ? preview.ids.at(preview.index) : undefined

  useEffect(() => {
    setDetails(null)
    if (!id) return
    let alive = true
    window.api
      .assetDetails(id)
      .then((d) => alive && setDetails(d))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [id])

  useEffect(() => {
    if (!preview) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closePreview()
      if (e.key === 'ArrowRight' && preview.index < preview.ids.length - 1) setPreviewIndex(preview.index + 1)
      if (e.key === 'ArrowLeft' && preview.index > 0) setPreviewIndex(preview.index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview, closePreview, setPreviewIndex])

  if (!preview || !id) return null
  // localDateTime is local time without a zone, so it is shown as UTC as is.
  const when = details?.localDateTime ?? details?.fileCreatedAt
  const place = [details?.city, details?.country].filter(Boolean).join(', ')

  return (
    <div className="preview" onClick={closePreview}>
      <div className="preview-img" onClick={(e) => e.stopPropagation()}>
        <img src={previewUrl(id)} alt="" draggable={false} />
      </div>
      <div className="preview-bar" onClick={(e) => e.stopPropagation()}>
        <div className="preview-meta">
          <strong>{details?.originalFileName ?? ''}</strong>
          <span className="muted small">
            {when ? fullDateLabel(when) : ''}
            {place ? ` · ${place}` : ''}
            {` · ${preview.index + 1}/${preview.ids.length}`}
          </span>
        </div>
        <div className="preview-actions">
          <button
            type="button"
            className="btn ghost"
            disabled={preview.index === 0}
            onClick={() => setPreviewIndex(preview.index - 1)}
          >
            ←
          </button>
          <button
            type="button"
            className="btn ghost"
            disabled={preview.index >= preview.ids.length - 1}
            onClick={() => setPreviewIndex(preview.index + 1)}
          >
            →
          </button>
          <button type="button" className="btn primary" disabled={inBasket.has(id)} onClick={() => addToBasket([id])}>
            {inBasket.has(id) ? t('preview.inBasket') : t('action.addToBasket')}
          </button>
          <button type="button" className="btn ghost" onClick={closePreview}>
            {t('preview.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
