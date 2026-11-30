import { useEffect, useState } from 'react'
import type { Album } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { errorText, thumbUrl } from '../util'
import { TimelineView } from './TimelineView'
import { AddAllButton } from './common'

export function AlbumsView({ thumbSize }: { thumbSize: number }): React.JSX.Element {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Album | null>(null)

  useEffect(() => {
    window.api
      .albums()
      .then(setAlbums)
      .catch((e) => setError(errorText(e)))
  }, [])

  if (open) {
    return (
      <TimelineView
        filter={{ albumId: open.id }}
        title={open.albumName || t('albums.untitled')}
        subtitle={`${t('items', { n: open.assetCount })}${open.shared ? ` · ${t('albums.shared')}` : ''}`}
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
          {albums && <div className="muted small">{t('albums.count', { n: albums.length })}</div>}
        </div>
      </div>
      <div className="scroller pad">
        {error ? (
          <div className="empty">{t('albums.loadFailed', { error })}</div>
        ) : !albums ? (
          <div className="empty">{t('albums.loading')}</div>
        ) : albums.length === 0 ? (
          <div className="empty">{t('albums.none')}</div>
        ) : (
          <div className="cards">
            {albums.map((a) => (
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
      <div className="muted small">
        {t('items', { n: album.assetCount })}
        {album.shared ? ` · ${t('albums.shared')}` : ''}
      </div>
    </button>
  )
}
