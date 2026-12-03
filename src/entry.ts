import './ui/style.css'
import './ui/atlas.css'
import './ui/gallery.css'
import './ui/battle.css'
import './ui/modes.css'
import './ui/loop.css'
import './ui/progression.css'
import './ui/tokens.css'
import './ui/eventBanner.css'
import './ui/access.css'
import './ui/font-faces.css'
import './ui/typography.css'
import { app, save, synth, install, iosSafari, persist, notify, cacheOffline } from './workshop'
import { installDue } from './core/loop'
import { beginIntent, currentIntent, finishIntent, syncHistory } from './ui/navigation'
import { tr } from './ui/common'
import { prepareAction, warmScreens } from './screenModules'

if (!location.hash.startsWith('#c=')) syncHistory()
const early = new AbortController()
let controller: Promise<typeof import('./main')> | undefined
function activate() {
  controller ??= import('./main').then(module => {
    early.abort()
    return module
  }).catch(error => {
    controller = undefined
    throw error
  })
  return controller
}
let navigating: number | undefined
if (location.hash.startsWith('#c=') || location.search === '?daily=1') void activate().catch(() => notify(tr('loadFailed')))
app.addEventListener('click', async event => {
  const button = (event.target as Element).closest<HTMLElement>('[data-act]')
  if (!button || (navigating !== undefined && currentIntent(navigating))) return
  const intent = beginIntent()
  navigating = intent
  synth.unlock()
  synth.play('tap')
  try {
    const [{ dispatch }] = await Promise.all([activate(), prepareAction(button.dataset.act!)])
    if (currentIntent(intent)) await dispatch(button.dataset.act!, Number(button.dataset.n ?? 0), intent)
  } catch { notify(tr('loadFailed')) }
  finally { if (navigating === intent) navigating = undefined; finishIntent(intent) }
}, { signal: early.signal })
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save.visits.lastActive = Date.now()
    persist()
  } else {
    // The live controller handles a resumed visit and a possible day change.
    void activate().then(module => module.resumeVisit()).catch(() => notify(tr('loadFailed')))
  }
}, { signal: early.signal })

install.changed = () => { if (installDue(save, Date.now())) void activate().catch(() => notify(tr('loadFailed'))) }
if ((iosSafari() || install.event) && installDue(save, Date.now())) install.changed()
const warm = () => {
  cacheOffline()
  void Promise.all([activate(), warmScreens()]).catch(() => {})
}
requestAnimationFrame(() => requestAnimationFrame(() => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => { void activate().catch(() => {}) })
}))
setTimeout(() => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 2500 })
  else warm()
}, 1500)
