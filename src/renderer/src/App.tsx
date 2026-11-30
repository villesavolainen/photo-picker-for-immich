import { useEffect, useRef, useState } from 'react'
import { t, type MsgKey } from '../../shared/i18n'
import type { ConnectionInfo, Settings } from '../../shared/types'
import { BasketPanel } from './components/BasketPanel'
import { Login, SettingsDialog } from './components/Connection'
import { Preview } from './components/Preview'
import { Logo } from './components/Logo'
import { UpdateBar } from './components/Update'
import { appVersion } from './util'
import { AppProvider, useApp } from './context'
import { AlbumsView } from './views/AlbumsView'
import { PeopleView } from './views/PeopleView'
import { PlacesView } from './views/PlacesView'
import { TimelineView } from './views/TimelineView'

type ViewName = 'timeline' | 'albums' | 'people' | 'places'

const NAV: { id: ViewName; label: MsgKey }[] = [
  { id: 'timeline', label: 'nav.timeline' },
  { id: 'albums', label: 'nav.albums' },
  { id: 'people', label: 'nav.people' },
  { id: 'places', label: 'nav.places' }
]

export function App(): React.JSX.Element {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

function Shell(): React.JSX.Element {
  const { toasts, toast } = useApp()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [info, setInfo] = useState<ConnectionInfo | null>(null)
  const [status, setStatus] = useState<'checking' | 'login' | 'ready' | 'offline'>('checking')
  const [offlineError, setOfflineError] = useState<string | null>(null)
  const [view, setView] = useState<ViewName>('timeline')
  const [showSettings, setShowSettings] = useState(false)
  const [thumbSize, setThumbSize] = useState(180)
  // Incremented when the connection changes, so the views reload.
  const [epoch, setEpoch] = useState(0)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const connect = async (s: Settings): Promise<void> => {
    if (!s.serverUrl || !s.hasApiKey) {
      setStatus('login')
      return
    }
    setStatus('checking')
    const res = await window.api.connectionInfo()
    if (res.ok) {
      setInfo(res.info)
      setStatus('ready')
      if (res.info.versionWarning) toast(res.info.versionWarning)
    } else {
      setOfflineError(res.message)
      // Rejected key: ask for a new one. Other errors: the server is not responding.
      setStatus(res.status === 401 ? 'login' : 'offline')
    }
  }

  useEffect(() => {
    window.api.getSettings().then((s) => {
      setSettings(s)
      setThumbSize(s.thumbSize)
      void connect(s)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--thumb', `${thumbSize}px`)
  }, [thumbSize])

  const changeThumbSize = (v: number): void => {
    setThumbSize(v)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => void window.api.updateSettings({ thumbSize: v }), 500)
  }

  if (!settings || status === 'checking') return <div className="splash">{t('app.connecting')}</div>

  if (status === 'login') {
    return (
      <Login
        settings={settings}
        onDone={async (i) => {
          setSettings(await window.api.getSettings())
          setInfo(i)
          setStatus('ready')
          setEpoch((n) => n + 1)
        }}
      />
    )
  }

  if (status === 'offline') {
    return (
      <div className="splash">
        <div className="login-card">
          <h1>{t('offline.title')}</h1>
          <p className="muted">{offlineError}</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => void connect(settings)}>
              {t('offline.retry')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setStatus('login')}>
              {t('offline.settings')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">
          <Logo size={30} />
          <span>{t('app.name')}</span>
        </div>
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`nav-item${view === n.id ? ' is-active' : ''}`}
            onClick={() => setView(n.id)}
          >
            {t(n.label)}
          </button>
        ))}
        <div className="spacer" />
        <label className="size-ctl">
          <span className="small muted">{t('sidebar.thumbSize')}</span>
          <input type="range" min={100} max={360} step={10} value={thumbSize} onChange={(e) => changeThumbSize(Number(e.target.value))} />
        </label>
        <button type="button" className="nav-item" onClick={() => setShowSettings(true)}>
          {t('sidebar.settings')}
        </button>
        {info?.userName && <div className="small muted user">{info.userName}</div>}
        <div className="small muted version">v{appVersion()}</div>
      </nav>

      <div className="center">
        <UpdateBar />
        <main className="main" key={`${view}-${epoch}`}>
        {view === 'timeline' && <TimelineView filter={{}} title={t('nav.timeline')} thumbSize={thumbSize} />}
        {view === 'albums' && <AlbumsView thumbSize={thumbSize} />}
        {view === 'people' && <PeopleView thumbSize={thumbSize} />}
        {view === 'places' && <PlacesView thumbSize={thumbSize} />}
        </main>
      </div>

      <BasketPanel />
      <Preview />

      {showSettings && (
        <SettingsDialog
          settings={settings}
          info={info}
          onClose={() => setShowSettings(false)}
          onSaved={(s, i) => {
            setSettings(s)
            if (i) {
              setInfo(i)
              setEpoch((n) => n + 1)
            }
            setShowSettings(false)
            toast(t('toast.settingsSaved'))
          }}
          onLogout={async () => {
            const s = await window.api.updateSettings({ apiKey: '' })
            setSettings(s)
            setShowSettings(false)
            setStatus('login')
          }}
        />
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.message}
          </div>
        ))}
      </div>
    </div>
  )
}
