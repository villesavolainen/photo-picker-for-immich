import { useState } from 'react'
import { t, type LangPref } from '../../../shared/i18n'
import type { ConnectionInfo, RawMode, Settings } from '../../../shared/types'
import { errorText } from '../util'
import { Logo } from './Logo'
import { UpdateSettings } from './Update'

/** First start: server address and API key. */
export function Login({ settings, onDone }: { settings: Settings; onDone(info: ConnectionInfo): void }): React.JSX.Element {
  const [url, setUrl] = useState(settings.serverUrl)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const info = await window.api.testConnection(url, key)
      await window.api.updateSettings({ serverUrl: url, apiKey: key || undefined })
      onDone(info)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <Logo size={56} />
          <h1>{t('app.name')}</h1>
        </div>
        <p className="muted">{t('login.intro')}</p>
        <label>
          {t('field.server')}
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://photos.example.com" required autoFocus />
        </label>
        <label>
          {t('field.apiKey')}
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            type="password"
            placeholder={settings.hasApiKey ? t('login.keySaved') : t('login.keyPaste')}
            required={!settings.hasApiKey}
          />
        </label>
        <p className="muted small">{t('login.help')}</p>
        {error && <div className="form-error">{error}</div>}
        <button type="submit" className="btn primary wide" disabled={busy}>
          {busy ? t('app.connecting') : t('login.connect')}
        </button>
      </form>
    </div>
  )
}

interface SettingsDialogProps {
  settings: Settings
  info: ConnectionInfo | null
  onClose(): void
  onSaved(s: Settings, info?: ConnectionInfo): void
  onLogout(): void
  onShowNotes(): void
}

export function SettingsDialog({ settings, info, onClose, onSaved, onLogout, onShowNotes }: SettingsDialogProps): React.JSX.Element {
  const [url, setUrl] = useState(settings.serverUrl)
  const [key, setKey] = useState('')
  const [folder, setFolder] = useState(settings.folder)
  const [cacheMb, setCacheMb] = useState(settings.cacheMb)
  const [language, setLanguage] = useState<LangPref>(settings.language)
  const [autoUpdate, setAutoUpdate] = useState(settings.autoUpdate)
  const [rawMode, setRawMode] = useState<RawMode>(settings.rawMode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const connChanged = url !== settings.serverUrl || key !== ''
      let newInfo: ConnectionInfo | undefined
      if (connChanged) newInfo = await window.api.testConnection(url, key)
      // If the language changes, the main process reloads the windows after saving.
      const s = await window.api.updateSettings({
        serverUrl: connChanged ? url : undefined,
        apiKey: key || undefined,
        folder,
        cacheMb,
        language,
        autoUpdate,
        rawMode
      })
      onSaved(s, newInfo)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onSubmit={save} onClick={(e) => e.stopPropagation()}>
        <h2>{t('settings.title')}</h2>
        {info && (
          <p className="muted small">
            {t('settings.connectedAs', { user: info.userName ?? t('settings.user'), version: info.serverVersion })}
          </p>
        )}
        <label>
          {t('field.server')}
          <input value={url} onChange={(e) => setUrl(e.target.value)} required />
        </label>
        <label>
          {t('field.apiKey')}
          <input value={key} onChange={(e) => setKey(e.target.value)} type="password" placeholder={t('settings.keyUnchanged')} />
        </label>
        {settings.apiKeyPlain && <p className="form-warn">{t('settings.keyPlainWarning')}</p>}
        <label>
          {t('settings.folder')}
          <div className="row">
            <input value={folder} onChange={(e) => setFolder(e.target.value)} />
            <button
              type="button"
              className="btn ghost"
              onClick={async () => {
                const f = await window.api.chooseFolder()
                if (f) setFolder(f)
              }}
            >
              {t('settings.choose')}
            </button>
          </div>
        </label>
        <label>
          {t('settings.cache')}
          <input type="number" min={100} step={100} value={cacheMb} onChange={(e) => setCacheMb(Number(e.target.value))} />
        </label>
        <label>
          {t('settings.raw')}
          <select value={rawMode} onChange={(e) => setRawMode(e.target.value as RawMode)}>
            <option value="ask">{t('settings.rawAsk')}</option>
            <option value="yes">{t('settings.rawYes')}</option>
            <option value="no">{t('settings.rawNo')}</option>
          </select>
          <span className="small muted field-hint">{t('settings.rawHint')}</span>
        </label>
        <label>
          {t('settings.language')}
          <select value={language} onChange={(e) => setLanguage(e.target.value as LangPref)}>
            <option value="auto">{t('settings.langAuto')}</option>
            <option value="fi">Suomi</option>
            <option value="en">English</option>
          </select>
        </label>
        <UpdateSettings autoUpdate={autoUpdate} onAutoUpdateChange={setAutoUpdate} onShowNotes={onShowNotes} />
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn ghost danger" onClick={onLogout}>
            {t('settings.logout')}
          </button>
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? t('settings.saving') : t('settings.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
