import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang, t } from '../../shared/i18n'
import { App } from './App'
import { MiniBasket } from './MiniBasket'
import { setAppVersion, setPlatform } from './util'
import './styles.css'

// Language and platform are read before rendering, so all text is in the right language at once.
const info = window.api.appInfo()
setLang(info.lang)
setPlatform(info.platform)
setAppVersion(info.version)
document.documentElement.lang = info.lang

// The mini basket loads the same page with #mini.
const isMini = window.location.hash === '#mini'
if (isMini) document.documentElement.classList.add('is-mini')
document.title = isMini ? t('basket.title') : t('app.name')

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>{isMini ? <MiniBasket /> : <App />}</StrictMode>
)
