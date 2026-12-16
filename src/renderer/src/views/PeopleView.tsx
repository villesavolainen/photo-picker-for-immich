import { useEffect, useMemo, useState } from 'react'
import type { Person } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { errorText, personUrl } from '../util'
import { AddAllButton, SearchBox } from './common'
import { useOnRefresh } from '../context'
import { TimelineView } from './TimelineView'

export function PeopleView({ thumbSize }: { thumbSize: number }): React.JSX.Element {
  const [people, setPeople] = useState<Person[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Person | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    window.api
      .people()
      .then(setPeople)
      .catch((e) => setError(errorText(e)))
  }, [])

  useOnRefresh(async (alive) => {
    const list = await window.api.people()
    if (!alive()) return
    setPeople(list)
    setError(null)
    // Pick up a renamed person; keep the view open even if the person is now hidden.
    setOpen((o) => (o ? (list.find((p) => p.id === o.id) ?? o) : o))
  })

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return (people ?? []).filter((p) => !q || p.name.toLocaleLowerCase().includes(q))
  }, [people, query])

  if (open) {
    return (
      <TimelineView
        filter={{ personId: open.id }}
        title={open.name}
        onBack={() => setOpen(null)}
        thumbSize={thumbSize}
        actions={<AddAllButton label={t('people.addAll')} load={() => window.api.allTimelineIds({ personId: open.id })} />}
      />
    )
  }

  return (
    <div className="view">
      <div className="toolbar">
        <div className="toolbar-title">
          <h1>{t('people.title')}</h1>
          {people && <div className="muted small">{t('people.count', { n: people.length })}</div>}
        </div>
        <div className="toolbar-actions">
          <SearchBox value={query} onChange={setQuery} placeholder={t('people.search')} />
        </div>
      </div>
      <div className="scroller pad">
        {error ? (
          <div className="empty">{t('people.loadFailed', { error })}</div>
        ) : !people ? (
          <div className="empty">{t('people.loading')}</div>
        ) : shown.length === 0 ? (
          <div className="empty">{people.length ? t('common.noMatches') : t('people.none')}</div>
        ) : (
          <div className="people">
            {shown.map((p) => (
              <button key={p.id} type="button" className="person" onClick={() => setOpen(p)}>
                <img src={personUrl(p.id)} loading="lazy" alt="" draggable={false} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
