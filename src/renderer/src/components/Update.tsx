import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import type { UpdateState } from '../../../shared/types'
import { appVersion, dateTimeLabel } from '../util'

/** Update state from the main process; refreshed by events. */
export function useUpdateState(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null)
  useEffect(() => {
    window.api.getUpdateState().then(setState)
    return window.api.onUpdateChanged(setState)
  }, [])
  return state
}

/**
 * Bar at the top of the main window: shown when a new version is found, downloading or ready.
 * Errors from automatic checks are not shown here; they appear in Settings.
 */
export function UpdateBar(): React.JSX.Element | null {
  const state = useUpdateState()
  const [dismissed, setDismissed] = useState<string | null>(null)
  if (!state) return null

  if (state.status === 'available' && dismissed !== state.version) {
    return (
      <div className="update-bar" role="status">
        <span className="update-text">{t('update.available', { version: state.version })}</span>
        <a className="link-btn" href={state.notesUrl} target="_blank" rel="noreferrer">
          {t('update.whatsNew')}
        </a>
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => setDismissed(state.version)}>
          {t('update.later')}
        </button>
        {state.downloadUrl ? (
          // macOS: the app cannot update itself; the new version is downloaded in the browser.
          <a className="btn primary" href={state.downloadUrl} target="_blank" rel="noreferrer">
            {t('update.download')}
          </a>
        ) : (
          <button type="button" className="btn primary" onClick={() => window.api.downloadUpdate()}>
            {t('update.updateNow')}
          </button>
        )}
      </div>
    )
  }
  if (state.status === 'downloading') {
    return (
      <div className="update-bar" role="status">
        <span className="update-text">{t('update.downloading', { version: state.version, percent: state.percent })}</span>
        <div className="update-progress" aria-hidden="true">
          <div style={{ width: `${state.percent}%` }} />
        </div>
      </div>
    )
  }
  if (state.status === 'ready') {
    return (
      <div className="update-bar" role="status">
        <span className="update-text">{t('update.ready', { version: state.version })}</span>
        <span className="spacer" />
        <button type="button" className="btn primary" onClick={() => window.api.installUpdate()}>
          {t('update.restart')}
        </button>
      </div>
    )
  }
  if (state.status === 'error' && state.during === 'download') {
    return (
      <div className="update-bar is-error" role="alert">
        <span className="update-text">{t('update.downloadError', { error: state.message })}</span>
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => window.api.checkForUpdates()}>
          {t('update.retry')}
        </button>
      </div>
    )
  }
  return null
}

/** Updates section in Settings: version, automatic check and "Check now". */
export function UpdateSettings({
  autoUpdate,
  onAutoUpdateChange,
  onShowNotes
}: {
  autoUpdate: boolean
  onAutoUpdateChange(v: boolean): void
  /** Opens the "What's new" view. */
  onShowNotes(): void
}): React.JSX.Element {
  const state = useUpdateState()
  const busy = state?.status === 'checking' || state?.status === 'downloading'
  const unsupported = state?.status === 'unsupported'

  let status: React.ReactNode = null
  if (state) {
    switch (state.status) {
      case 'unsupported':
        status = t('update.unsupported')
        break
      case 'idle':
        status = state.lastCheck ? t('update.lastChecked', { time: dateTimeLabel(state.lastCheck) }) : null
        break
      case 'checking':
        status = t('update.checking')
        break
      case 'none':
        status = `${t('update.upToDate')} ${t('update.lastChecked', { time: dateTimeLabel(state.lastCheck) })}`
        break
      case 'available':
        status = (
          <>
            {t('update.available', { version: state.version })}{' '}
            {state.downloadUrl ? (
              <a className="link-btn" href={state.downloadUrl} target="_blank" rel="noreferrer">
                {t('update.download')}
              </a>
            ) : (
              <button type="button" className="link-btn" onClick={() => window.api.downloadUpdate()}>
                {t('update.updateNow')}
              </button>
            )}
          </>
        )
        break
      case 'downloading':
        status = t('update.downloading', { version: state.version, percent: state.percent })
        break
      case 'ready':
        status = (
          <>
            {t('update.ready', { version: state.version })}{' '}
            <button type="button" className="link-btn" onClick={() => window.api.installUpdate()}>
              {t('update.restart')}
            </button>
          </>
        )
        break
      case 'error':
        status = t(state.during === 'check' ? 'update.checkError' : 'update.downloadError', { error: state.message })
        break
    }
  }

  return (
    <fieldset className="settings-group">
      <legend>{t('update.title')}</legend>
      <div className="row">
        <span className="update-version">{t('update.version', { version: appVersion() })}</span>
        <button type="button" className="link-btn" onClick={onShowNotes}>
          {t('update.releaseNotes')}
        </button>
        <span className="spacer" />
        <button
          type="button"
          className="btn ghost"
          disabled={busy || unsupported}
          onClick={() => window.api.checkForUpdates()}
        >
          {t('update.checkNow')}
        </button>
      </div>
      {status && <p className={`small ${state?.status === 'error' ? 'form-error' : 'muted'}`}>{status}</p>}
      <label className="check-row">
        <input
          type="checkbox"
          checked={autoUpdate}
          disabled={unsupported}
          onChange={(e) => onAutoUpdateChange(e.target.checked)}
        />
        {t('update.auto')}
      </label>
    </fieldset>
  )
}
