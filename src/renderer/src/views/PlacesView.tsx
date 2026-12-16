import { useEffect, useMemo, useState } from 'react'
import type { Asset, City } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { MonthSection, Toolbar, useSelectionKeys } from '../components/Gallery'
import { useApp, useOnRefresh, useSelection } from '../context'
import { errorText, groupByMonth, monthLabel, thumbUrl } from '../util'
import { SearchBox } from './common'

export function PlacesView({ thumbSize }: { thumbSize: number }): React.JSX.Element {
  const [cities, setCities] = useState<City[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<City | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    window.api
      .cities()
      .then(setCities)
      .catch((e) => setError(errorText(e)))
  }, [])

  useOnRefresh(async (alive) => {
    const list = await window.api.cities()
    if (!alive()) return
    setCities(list)
    setError(null)
  })

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return (cities ?? []).filter(
      (c) => !q || c.city.toLocaleLowerCase().includes(q) || (c.country ?? '').toLocaleLowerCase().includes(q)
    )
  }, [cities, query])

  if (open) return <CityView city={open} onBack={() => setOpen(null)} thumbSize={thumbSize} />

  return (
    <div className="view">
      <div className="toolbar">
        <div className="toolbar-title">
          <h1>{t('places.title')}</h1>
          {cities && <div className="muted small">{t('places.count', { n: cities.length })}</div>}
        </div>
        <div className="toolbar-actions">
          <SearchBox value={query} onChange={setQuery} placeholder={t('places.search')} />
        </div>
      </div>
      <div className="scroller pad">
        {error ? (
          <div className="empty">{t('places.loadFailed', { error })}</div>
        ) : !cities ? (
          <div className="empty">{t('places.loading')}</div>
        ) : shown.length === 0 ? (
          <div className="empty">{cities.length ? t('common.noMatches') : t('places.none')}</div>
        ) : (
          <div className="cards">
            {shown.map((c) => (
              <button key={`${c.city}|${c.country}`} type="button" className="card" onClick={() => setOpen(c)}>
                <div className="card-img">
                  <img src={thumbUrl(c.assetId)} loading="lazy" alt="" draggable={false} />
                </div>
                <div className="card-title">{c.city}</div>
                {c.country && <div className="muted small">{c.country}</div>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function CityView({ city, onBack, thumbSize }: { city: City; onBack(): void; thumbSize: number }): React.JSX.Element {
  const { addToBasket } = useApp()
  const [assets, setAssets] = useState<Asset[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api
      .cityAssets(city.city)
      .then(setAssets)
      .catch((e) => setError(errorText(e)))
  }, [city.city])

  useOnRefresh(async (alive) => {
    const list = await window.api.cityAssets(city.city)
    if (!alive()) return
    setAssets(list)
    setError(null)
  })

  const order = useMemo(() => (assets ?? []).map((a) => a.id), [assets])
  const months = useMemo(() => groupByMonth(assets ?? []), [assets])
  const selection = useSelection(order)
  useSelectionKeys(selection, order)

  return (
    <div className="view">
      <Toolbar
        title={city.city}
        subtitle={[city.country, assets ? t('photos', { n: assets.length }) : null].filter(Boolean).join(' · ')}
        onBack={onBack}
        selection={selection}
        actions={
          assets && assets.length > 0 ? (
            <button type="button" className="btn primary" onClick={() => addToBasket(order)}>
              {t('places.addAll')}
            </button>
          ) : null
        }
      />
      <div className="view-body">
        <div className="scroller">
          {error ? (
            <div className="empty">{t('view.loadFailed', { error })}</div>
          ) : !assets ? (
            <div className="empty">{t('view.loadingPhotos')}</div>
          ) : assets.length === 0 ? (
            <div className="empty">{t('view.noPhotos')}</div>
          ) : (
            months.map((m) => (
              <MonthSection
                key={m.month}
                id={m.month}
                label={monthLabel(m.month)}
                count={m.assets.length}
                assets={m.assets}
                selection={selection}
                order={order}
                thumbSize={thumbSize}
                onSelectMonth={() => selection.toggleGroup(m.assets.map((a) => a.id))}
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}
