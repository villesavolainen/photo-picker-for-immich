import { useEffect, useMemo, useState } from 'react'
import type { Album } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { errorText, thumbUrl } from '../util'
import { useOnRefresh } from '../context'
import { TimelineView } from './TimelineView'
import { AddAllButton } from './common'

type AlbumFilter = 'all' | 'mine' | 'shared'
const FILTER_KEY = 'albumFilter'

function savedFilter(): AlbumFilter {
  try {
    const v = localStorage.getItem(FILTER_KEY)
    return v === 'mine' || v === 'shared' ? v : 'all'
  } catch {
    return 'all'
  }
}

/** "12 items · shared" for own albums, "12 items · Shared by Aino" for albums shared with you. */
function albumInfo(album: Album): string {
  const items = t('items', { n: album.assetCount })
  if (album.sharedWithMe) return `${items} · ${album.ownerName ? t('albums.sharedBy', { name: album.ownerName }) : t('albums.sharedWithMe')}`
  return album.shared ? `${items} · ${t('albums.shared')}` : items
}

export function AlbumsView({ thumbSize }: { thumbSize: number }): React.JSX.Element {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Album | null>(null)
  const [filter, setFilterState] = useState<AlbumFilter>(savedFilter)
  const setFilter = (f: AlbumFilter): void => {
    setFilterState(f)
    try {
      localStorage.setItem(FILTER_KEY, f)
    } catch {
      /* the choice is only remembered for convenience */
    }
  }
  const hasShared = Boolean(albums?.some((a) => a.sharedWithMe))
  // Without albums shared with you, the filter is hidden and everything is shown.
  const shown = useMemo(() => {
    if (!albums || !hasShared || filter === 'all') return albums
    return albums.filter((a) => (filter === 'shared' ? a.sharedWithMe : !a.sharedWithMe))
  }, [albums, filter, hasShared])

  useEffect(() => {
    window.api
      .albums()
      .then(setAlbums)
      .catch((e) => setError(errorText(e)))
  }, [])

  useOnRefresh(async (alive) => {
    const list = await window.api.albums()
    if (!alive()) return
    setAlbums(list)
    setError(null)
    // Keep the open album open with fresh details; go back to the list if it was deleted.
    setOpen((o) => (o ? (list.find((a) => a.id === o.id) ?? null) : o))
  })

  if (open) {
    return (
      <TimelineView
        filter={{ albumId: open.id }}
        title={open.albumName || t('albums.untitled')}
        subtitle={albumInfo(open)}
        onBack={() => setOpen(null)}
        thumbSize={thumbSize}
        actions={<AddAllButton label={t('albums.addAll')} load={() => window.api.allTimelineIds({ albumId: open.id })} />}
      />
    )
  }

  return (
    <div className="view">
      <div className="toolbar">
        <div className="toolbar-title">
          <h1>{t('albums.title')}</h1>
          {shown && <div className="muted small">{t('albums.count', { n: shown.length })}</div>}
        </div>
        {hasShared && (
          <div className="segmented" role="group" aria-label={t('albums.filter')}>
            {(['all', 'mine', 'shared'] as const).map((f) => (
              <button key={f} type="button" className={filter === f ? 'is-on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {t(`albums.filter.${f}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="scroller pad">
        {error ? (
          <div className="empty">{t('albums.loadFailed', { error })}</div>
        ) : !shown ? (
          <div className="empty">{t('albums.loading')}</div>
        ) : shown.length === 0 ? (
          <div className="empty">{t('albums.none')}</div>
        ) : (
          <div className="cards">
            {shown.map((a) => (
              <AlbumCard key={a.id} album={a} onOpen={() => setOpen(a)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function AlbumCard({ album, onOpen }: { album: Album; onOpen(): void }): React.JSX.Element {
  return (
    <button type="button" className="card" onClick={onOpen}>
      <div className="card-img">
        {album.albumThumbnailAssetId ? (
          <img src={thumbUrl(album.albumThumbnailAssetId)} loading="lazy" alt="" draggable={false} />
        ) : (
          <div className="card-noimg" />
        )}
      </div>
      <div className="card-title">{album.albumName || t('albums.untitled')}</div>
      <div className="muted small">{albumInfo(album)}</div>
    </button>
  )
}
