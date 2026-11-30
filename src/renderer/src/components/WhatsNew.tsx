import { Fragment } from 'react'
import { dateLocale, getLang, t } from '../../../shared/i18n'
import type { Release, ReleaseNotes } from '../../../shared/types'

/**
 * Small notice in the sidebar after an update. It never opens anything by itself: the user can
 * open the notes now, dismiss the notice, or find the notes later in Settings or under the
 * version number.
 */
export function WhatsNewReminder({
  version,
  onOpen,
  onDismiss
}: {
  version: string
  onOpen(): void
  onDismiss(): void
}): React.JSX.Element {
  return (
    <div className="whats-new-reminder" role="status">
      <button type="button" className="whats-new-open" onClick={onOpen}>
        <span className="whats-new-title">{t('notes.updated', { version })}</span>
        <span className="whats-new-link">{t('notes.seeWhatsNew')}</span>
      </button>
      <button type="button" className="whats-new-close" title={t('notes.dismiss')} aria-label={t('notes.dismiss')} onClick={onDismiss}>
        ×
      </button>
    </div>
  )
}

/** "What's new" view: the release notes bundled with the app, newest first. */
export function WhatsNewView({ notes }: { notes: ReleaseNotes | null }): React.JSX.Element {
  return (
    <div className="view">
      <div className="toolbar">
        <div className="toolbar-title">
          <h1>{t('notes.title')}</h1>
          <div className="muted small">{t('notes.installed', { version: notes?.version ?? '' })}</div>
        </div>
      </div>
      <div className="scroller pad">
        <div className="release-notes">
          {getLang() !== 'en' && <p className="muted small">{t('notes.englishOnly')}</p>}
          {!notes ? (
            <div className="empty">{t('notes.loading')}</div>
          ) : notes.releases.length === 0 ? (
            <div className="empty">{t('notes.none')}</div>
          ) : (
            notes.releases.map((r) => <ReleaseSection key={r.version ?? 'unreleased'} release={r} current={notes.version} />)
          )}
        </div>
      </div>
    </div>
  )
}

function ReleaseSection({ release, current }: { release: Release; current: string }): React.JSX.Element {
  const date = release.date ? new Date(`${release.date}T12:00:00`).toLocaleDateString(dateLocale(), { dateStyle: 'long' }) : null
  return (
    <section className="release">
      <h2>
        {release.version ? t('notes.version', { version: release.version }) : t('notes.unreleased')}
        {release.version === current && <span className="release-badge">{t('notes.current')}</span>}
      </h2>
      {date && <div className="muted small">{date}</div>}
      <Markdown text={release.notes} />
    </section>
  )
}

/** Renders the small Markdown subset used in CHANGELOG.md: ### headings, - lists, paragraphs. */
function Markdown({ text }: { text: string }): React.JSX.Element {
  const blocks: React.ReactNode[] = []
  let list: string[] = []
  let para: string[] = []
  const flush = (): void => {
    if (list.length) {
      const items = list
      blocks.push(
        <ul key={blocks.length}>
          {items.map((li, i) => (
            <li key={i}>{inline(li)}</li>
          ))}
        </ul>
      )
      list = []
    }
    if (para.length) {
      blocks.push(<p key={blocks.length}>{inline(para.join(' '))}</p>)
      para = []
    }
  }
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      flush()
    } else if (/^#{3,6} /.test(line)) {
      flush()
      blocks.push(<h3 key={blocks.length}>{inline(line.replace(/^#+ /, ''))}</h3>)
    } else if (/^\s*[-*] /.test(line)) {
      if (para.length) flush()
      list.push(line.replace(/^\s*[-*] /, ''))
    } else if (list.length && /^\s+/.test(line)) {
      list[list.length - 1] += ' ' + line.trim()
    } else {
      if (list.length) flush()
      para.push(line.trim())
    }
  }
  flush()
  return <>{blocks}</>
}

/** **bold**, `code` and [text](url) (shown as text only; the notes view has no external links). */
function inline(s: string): React.ReactNode {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g)
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>
    const link = p.match(/^\[([^\]]+)\]\([^)]+\)$/)
    if (link) return <Fragment key={i}>{link[1]}</Fragment>
    return <Fragment key={i}>{p}</Fragment>
  })
}
