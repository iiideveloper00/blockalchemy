import { currentFestival, schedules, loadProgram, programFor, scheduleForLook } from './ui/eventCatalog'
import { selectPalette } from './render/palette'
import { reconcile } from './core/events/festival'
import { alchemists, dailyHeroes, dayKey } from './core/model'
import { Journal, TrialRulesPending } from './core/journal'
import { claimableDust, welcomeDue } from './core/loop'
import { loginRewards, visit, type Save } from './core/profile'
import { Synth } from './audio/synth'
import { loadNewAlchemists } from './render/alchemists'
import { enamelDefs } from './render/engraving'
import { plateDefs } from './render/plateDefs'
import { icon } from './render/icons'
import { btn, fmt, language, lng, tr } from './ui/common'
import { home } from './ui/home'
import { unlockFurnishings } from './core/workshop'
import { loadTrials, trialAt } from './ui/lazyTrials'

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
export const install = {
  event: undefined as InstallEvent | undefined,
  installed: false,
  changed: () => {},
}
export const iosSafari = () =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  /Safari/.test(navigator.userAgent) &&
  !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent)

window.addEventListener('beforeinstallprompt', event => {
  if (!/Android/i.test(navigator.userAgent)) return
  event.preventDefault()
  install.event = event as InstallEvent
  install.changed()
})
window.addEventListener('appinstalled', () => {
  install.installed = true
  install.event = undefined
  install.changed()
})

// Observe replacements even when another tab activates the update before our idle preload.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  let controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) location.reload()
    controlled = !!navigator.serviceWorker.controller
  })
}

export const journal = new Journal(() => localStorage, dayKey, trialAt)
async function openJournal() {
  try { return journal.load() }
  catch (error) {
    if (!(error instanceof TrialRulesPending)) throw error
    await loadTrials()
    return journal.load()
  }
}
export let save = await openJournal()
export async function loadSavedHeroArt(s: Save) {
  if ((s.profile.preferredHero ?? 0) >= dailyHeroes.length ||
      (s.run && alchemists.indexOf(s.run.hero) >= dailyHeroes.length)) await loadNewAlchemists()
}
await loadSavedHeroArt(save)
export function updateFestivals(now = Date.now()) {
  for (const e of schedules) {
    reconcile(save.profile,e,now)
    if (save.undoProfile) reconcile(save.undoProfile,e,now)
  }
}
export async function loadWornPrograms() {
  const { theme, sky } = save.profile
  const worn = new Set([theme, sky.material].filter(id => id >= 100).map(scheduleForLook))
  await Promise.allSettled([...worn].flatMap(e => e ? [loadProgram(e)] : []))
}
export function replaceSave(restored: Save) { save = restored }
export let saveError = false
export let pendingUpdate: ServiceWorker | null = null
let toastClock: ReturnType<typeof setTimeout> | undefined
export const app = document.querySelector<HTMLElement>('#app')!
export const synth = new Synth()
app.innerHTML =
  enamelDefs +
  plateDefs +
  '<div class="sky" aria-hidden="true"></div><article class="shell"><div class="bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="screen"></div><div id="overlay"></div><div id="toast" role="status"></div><div id="milestone" role="status"></div><div id="update"></div></article>'
export const screenEl = document.querySelector<HTMLElement>('#screen')!,
  overlay = document.querySelector<HTMLElement>('#overlay')!,
  toast = document.querySelector<HTMLElement>('#toast')!
export function notify(msg: string) {
  toast.textContent = msg
  toast.classList.add('show')
  clearTimeout(toastClock)
  toastClock = setTimeout(() => toast.classList.remove('show'), 2200)
}
export function persist() {
  unlockFurnishings(save.profile)
  try { saveError = !journal.write(save) }
  catch (error) {
    if (!(error instanceof TrialRulesPending)) throw error
    // Another tab may have opened a trial before this tab warmed the catalogue.
    void loadTrials().then(persist).catch(() => { saveError = true; notify(tr('saveFail')) })
    return
  }
  if (saveError) notify(tr(journal.issue ?? 'saveFail'))
}

export function appearance() {
  const p = save.profile
  selectPalette(p.settings)
  document.documentElement.toggleAttribute('data-large-text',p.settings.largeText)
  app.toggleAttribute('data-left-hand',p.settings.leftHand)
  app.toggleAttribute('data-high-contrast',p.settings.highContrast)
  language(p.settings.language)
  document.documentElement.lang = lng ? 'en' : 'zh-Hant-TW'
  document.title = tr('title') + ' · Blockalchemy'
  synth.sound = p.settings.sound
  synth.music = p.settings.music
  app.dataset.theme = String(p.theme)
  app.dataset.pot = String(p.sky.pot)
  app.toggleAttribute('data-reduced-motion', p.settings.reducedMotion)
}
export function paintHome() { return home(save, save.profile.preferredHero ?? 0) }
export let companions: typeof import('./ui/workshopScene') | undefined
let companionLoad: Promise<NonNullable<typeof companions>> | undefined
export function loadCompanions() {
  return companionLoad ??= import('./ui/workshopScene').then(module => companions = module).catch(error => {
    companionLoad = undefined
    throw error
  })
}
export function decorateHome() {
  const panel = screenEl.querySelector<HTMLElement>('.workshop-panel')
  if (!panel) return
  void loadCompanions().then(module => {
    if (!panel.isConnected || panel.classList.contains('workshop-ready')) return
    module.enhanceHome(panel, save, () => {
      if (!screenEl.inert) screenEl.querySelector<HTMLButtonElement>('[data-act="decorateWorkshop"]')?.click()
    })
  }).catch(() => {})
}
export function showWelcome() {
  const el = document.createElement('div')
  const p = save.profile,
    ready = claimableDust(p.daily)
  el.className = 'welcome-back'
  el.setAttribute('role', 'status')
  const gift = loginRewards[(p.login.streak - 1) % 7]
  const label = tr('welcomeBack') + ' · ' + tr('dustToday').replace('{n}', fmt(gift)) + ' · ' + tr('dustReady').replace('{n}', fmt(ready))
  el.innerHTML = '<span role="img" aria-label="' + label + '">' +
    icon('calendar', 20) + ' +' + fmt(gift) + icon('gemdust', 20) + ' ' + fmt(ready) + '</span>'
  screenEl.querySelector('.studio .art-panel')?.append(el)
  setTimeout(() => {
    el.remove()
    install.changed()
  }, 6000)
}

// Count the visit once, including when the first input arrives during an idle import.
const welcome = welcomeDue(save, Date.now())
save.visits.opens++
save.visits.lastActive = Date.now()
visit(save)
updateFestivals()
appearance()
screenEl.className = 'view v-home'
screenEl.innerHTML = paintHome()
decorateHome()
const openingFestival = currentFestival()
if (openingFestival) {
  void loadProgram(openingFestival).then(() => {
    if (screenEl.classList.contains('v-home') && openingFestival === currentFestival())
      synth.scene(-1, false, programFor(openingFestival).music)
  }).catch(() => {}) // The event button retries. The workshop keeps its default music.
}
persist()
if (welcome) showWelcome()
if (journal.issue) notify(tr(journal.issue))
window.addEventListener('pagehide', () => {
  if (!document.hidden) save.visits.lastActive = Date.now()
  persist()
})

export function cacheOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => {
      function ready() {
        if (reg.waiting && navigator.serviceWorker.controller) {
          pendingUpdate = reg.waiting
          const update = document.querySelector('#update')!
          if (!update.querySelector('button.rank-update')) update.innerHTML = btn('update', tr('updated'), 'pill')
        }
      }
      ready()
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', ready))
    })
    .catch(() => {})
}
