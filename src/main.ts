import { cabinet, eventDetail, nextTier, starPath, titleShelf, word } from './ui/progression'
import { claimStar, earnLight, equipLook, equipped, hasLook, source, starts } from './core/progression'
import { mutations, weekly } from './core/calendar'
import { skyEvents } from './i18n/progression'
import { chapters } from './i18n/modes'
import './ui/style.css'
import './ui/atlas.css'
import './ui/gallery.css'
import './ui/battle.css'
import './ui/modes.css'
import './ui/loop.css'
import './ui/progression.css'
import { departure, installArt } from './ui/loop'
import { claimableDust, completedMissions, installDue, welcomeDue } from './core/loop'
import { modeBoard, trialAtlas, trialRules } from './ui/modes'
import {
  newZen,
  openTrial,
  replayTrial,
  solveTrial,
  spendHint,
  trialMove,
  trialStars,
  zenMove,
} from './core/modes'
import { trialCatalog } from './core/trialCatalog'
import { SaveJournal } from './core/storage'
import * as gallery from './ui/gallery'
import { walls, wallDetail, prizeText } from './ui/collections'
import { labelled, relicRecipe } from './ui/illustrations'
import { animatePurchase, countRewards, pulsePotion } from './ui/rewards'
import { specimen } from './render/specimens'
import { stall } from './render/scenes'
import { enamelDefs } from './render/engraving'
import { encounters, nodeText } from './i18n/atlas'
import { heroText } from './i18n/catalog'
import { heroArt, keeperArt, relicArt, eventArt, landmarkArt, vista, plateDefs } from './render/portraits'
import { setCounts, themesByElement } from './core/relics'
import { events } from './core/events'
import { atlas, encounterScreen, relicTheme, stageName } from './ui/atlas'
import { chooseNode, nearestPlacement } from './core/game'
import { camp, collect, nodeKind, ordinary } from './core/route'
import { eventChoice } from './core/events'
import {
  claim,
  loginRewards,
  missionGoals,
  masteryLevel,
  endlessFloor,
  endlessScore,
  metrics,
  poolFor,
  seen,
  sync,
  visit,
  type Save,
} from './core/profile'
import { alchemists, boardWidth, bosses, dayKey, enchants, potions, type Run } from './core/model'
import {
  advance,
  anyMove,
  canTurn,
  evaluate,
  legal,
  newRun,
  normalizeMist,
  place,
  restoreSand,
  rotate,
  useItem,
  visible,
} from './core/game'
import { buy, rollShop, sell, slots } from './core/shop'
import { lesson, lessonDrops } from './core/lesson'
import { brew } from './ui/settlement'
import { bossText } from './i18n/catalog'
import { form } from './core/shapes'
import { relics } from './core/relics'
import { enchantText, potionText, relicText } from './i18n/catalog'
import { Synth } from './audio/synth'
import { gameUrl, shareCard } from './render/shareCard'
import { Board } from './render/board'
import { icon, relicIcon, tileSvg } from './render/art'
import * as v from './ui/views'
import { btn, fmt, set, tr, txt, type Screen } from './ui/views'
const journal = new SaveJournal(() => localStorage)
let save: Save = journal.load()
let welcome = welcomeDue(save, Date.now())
save.visits.opens++
save.visits.lastActive = Date.now()
let chapter = Math.floor((save.modes.trial?.id ?? 0) / 10)
let trialRun: Run | null = null
const currentTrial = () => trialCatalog[save.modes.trial!.id]
const app = document.querySelector<HTMLElement>('#app')!
const synth = new Synth()
app.innerHTML =
  enamelDefs +
  plateDefs +
  '<div class="sky" aria-hidden="true"></div><article class="shell"><div class="bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="screen"></div><div id="overlay"></div><div id="toast" role="status"></div><div id="milestone" role="status"></div><div id="update"></div></article>'
const screenEl = document.querySelector<HTMLElement>('#screen')!,
  overlay = document.querySelector<HTMLElement>('#overlay')!,
  toast = document.querySelector<HTMLElement>('#toast')!
let screen: Screen = 'home',
  previous: Screen = 'home',
  hero = save.profile.preferredHero ?? 0,
  heat = 0,
  tab = 0,
  daily = false,
  training: Run | null = null,
  lessonBack = false,
  lessonStep = 0
let cardFile: File | null = null
let sharePreview = ''
let lookFocus = 0, starFocus = 0, displayedSeason = 0, received = false
let wallPage = 0
let mapFocus = -1
let pendingGift = -1
let firstCut = -1
let tapPreview: { x: number; y: number; hit: number; cells: number[] } | null = null
const onTray = (item: string) => item === 'turn' || item === 'pebble'
let board: Board | undefined,
  selected = -1,
  aim = -1,
  shopIndex = -1,
  modal = false,
  returnFocus: HTMLElement | null = null
let toastClock: ReturnType<typeof setTimeout> | undefined,
  anim: { end: () => void } | null = null
let pendingUpdate: ServiceWorker | null = null,
  updated = false,
  saveError = false
const getRun = () =>
  screen === 'trial'
    ? trialRun
    : screen === 'zen'
      ? save.modes.zen
      : screen === 'tutorial'
        ? training
        : save.run
function notify(msg: string) {
  toast.textContent = msg
  toast.classList.add('show')
  clearTimeout(toastClock)
  toastClock = setTimeout(() => toast.classList.remove('show'), 2200)
}
function persist() {
  saveError = !journal.write(save)
  if (saveError) notify(tr(journal.issue ?? 'saveFail'))
}
function track() {
  const r = save.run
  if (!r) return
  const p = save.profile
  for (const id of r.route.gifts) seen(p, 0, id)
  for (const piece of r.deck) if (piece.enchant) seen(p, 1, enchants.indexOf(piece.enchant))
  if (r.phase === 'camp') seen(p, 1, enchants.indexOf(r.route.enchant))
  if (r.boss) seen(p, 2, bosses.indexOf(r.boss))
  seen(p, 3, alchemists.indexOf(r.hero))
  for (const it of r.relics) seen(p, 0, it.id)
  for (const o of r.shop) {
    if (o.kind === 'relic') seen(p, 0, o.id)
    if (o.kind === 'enchant') seen(p, 1, o.id)
  }
  visit(save)
  const stamps = p.sky.stamps.length
  const awards = p.achievements.length,
    missions = completedMissions(p.daily)
  sync(save)
  if (r.round === 2 && r.clearPending) save.visits.firstLayer = true
  for (const id of p.sky.stamps.slice(stamps)) milestone('star', skyEvents[mutations[id]][v.lng])
  for (const id of p.achievements.slice(awards)) milestone('award', set('achievement', id))
  completedMissions(p.daily).forEach((done, i) => {
    if (done && !missions[i])
      milestone('list', set('mission', i).replace('{n}', fmt(missionGoals(p.daily.day)[i])))
  })
  persist()
}
const milestoneQueue: string[] = []
function milestone(mark: string, label: string) {
  milestoneQueue.push(icon(mark, 22) + '<b>' + label + '</b>')
  if (milestoneQueue.length === 1) nextMilestone()
}
function nextMilestone() {
  const el = document.querySelector<HTMLElement>('#milestone')!
  el.innerHTML = milestoneQueue[0] ?? ''
  if (milestoneQueue.length)
    setTimeout(() => {
      milestoneQueue.shift()
      nextMilestone()
    }, 1850)
}
function close() {
  if (!modal) return
  if (overlay.querySelector('.install-art')) {
    save.visits.dismissedAt = Date.now()
    persist()
  }
  if (sharePreview) URL.revokeObjectURL(sharePreview)
  sharePreview = ''
  overlay.replaceChildren()
  modal = false
  screenEl.inert = false
  returnFocus?.focus({ preventScroll: true })
  showHudTips()
  returnFocus = null
}
function sheet(title: string, body: string, actions = '', key = 'flask') {
  if (!modal) returnFocus = document.activeElement as HTMLElement
  modal = true
  screenEl.inert = true
  overlay.innerHTML =
    '<div class="shade"><section role="dialog" aria-modal="true" aria-labelledby="dialogtitle" class="sheet"><header>' +
    v.badge(key, 3) +
    '<h2 id="dialogtitle">' +
    title +
    '</h2>' +
    v.ib('close', 'x', tr('close')) +
    '</header><div class="sheetbody">' +
    body +
    '</div>' +
    (actions ? '<footer>' + actions + '</footer>' : '') +
    '</section></div>'
  overlay.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
}
function go(next: Screen) {
  close()
  selected = -1
  aim = -1
  mapFocus = -1
  screen = next
  drawUI()
}
function phase() {
  if (!save.run) {
    go('home')
    return
  }
  const r = save.run,
    p = r.phase
  if (p === 'intro' && !r.boss && (r.endless || nodeKind(r) !== 'elite')) {
    r.phase = 'play'
    persist()
    go('play')
    const banner = document.createElement('button')
    banner.className = 'round-banner'
    banner.setAttribute('aria-label', tr('objective') + ' ' + r.target + ' · ' + tr('moves') + ' ' + r.steps)
    banner.innerHTML = icon('target', 22) + fmt(r.target) + '<i></i>' + icon('sand', 21) + r.steps
    screenEl.querySelector('.boardframe')!.append(banner)
    banner.onclick = () => banner.remove()
    setTimeout(() => banner.remove(), 1200)
    return
  }
  if (save.run.clearPending && (p === 'won' || p === 'shop' || p === 'reward')) {
    go('clear')
    return
  }
  go(p === 'lost' || p === 'won' ? 'end' : p)
}
function drawUI() {
  stopDrag()
  tapPreview = null
  board?.destroy()
  board = undefined
  const p = save.profile,
    r = getRun()
  if (visit(save)) persist()
  v.language(p.settings.language)
  document.documentElement.lang = v.lng ? 'en' : 'zh-Hant-TW'
  document.title = tr('title') + ' · Blockalchemy'
  const onJourney =
    r && ['route', 'reward', 'camp', 'event', 'play', 'shop', 'intro', 'tutorial', 'clear'].includes(screen)
  synth.scene(
    screen === 'zen' ? -2 : screen === 'trial' ? chapter : onJourney ? Math.floor(r.round / 3) : -1,
    !!r?.boss && ['intro', 'play'].includes(screen),
  )
  synth.sound = p.settings.sound
  synth.music = p.settings.music
  screenEl.className = 'view v-' + screen
  app.dataset.theme = String(p.theme)
  app.dataset.pot = String(p.sky.pot)
  app.toggleAttribute('data-reduced-motion', p.settings.reducedMotion)
  screenEl.dataset.keeper = screen === 'play' ? r?.boss || '' : ''
  let html = ''
  switch (screen) {
    case 'road':
      displayedSeason = p.sky.season
      html = starPath(p, starFocus, received)
      break
    case 'looks':
      html = cabinet(p, lookFocus)
      break
    case 'trials':
      html = trialAtlas(chapter, save.modes)
      break
    case 'trial':
    case 'zen':
      html = modeBoard(r!, screen === 'trial' ? currentTrial() : null, save)
      break
    case 'home':
      html = gallery.home(save, p.preferredHero ?? 0)
      break
    case 'departure':
      html = departure()
      break
    case 'choose':
      html = gallery.choose(save, hero, heat)
      break
    case 'route':
      html = atlas(r!, mapFocus, routeGuide())
      break
    case 'camp':
    case 'reward':
    case 'event':
      html = encounterScreen(r!)
      break
    case 'intro':
      html = gallery.intro(r!)
      break
    case 'play':
    case 'tutorial':
      html = v.game(
        save,
        r!,
        screen === 'tutorial' ? lessonStep : -1,
        aim >= 0 ? tr(onTray(r!.items[aim]) ? 'tapTray' : 'tapBoard') : selected >= 0 ? tr('firstTap') : '',
      )
      break
    case 'shop':
      html = gallery.shop(r!, !!save.undo && !r!.boss && r!.items.includes('sand'))
      break
    case 'clear':
      html = gallery.clearance(r!, save)
      break
    case 'end':
      html = gallery.result(save, r!)
      break
    case 'settings':
      html = v.settings(save, !!journal.backup())
      break
    case 'bag':
      html = v.bar(tr('bag')) + '<div class="scroll">' + v.pouch(r!, '', p.settings.marks, -1, p.sky.material) + '</div>'
      break
    case 'stats':
      html = v.stats(save)
      break
    default:
      html = walls(screen, save, tab, wallPage)
  }
  screenEl.innerHTML = html
  if (screen === 'road') {
    const port = screenEl.querySelector<HTMLElement>('.sky-window')!
    const node = port.querySelector<HTMLElement>('.star-node.focus')!
    port.scrollLeft = node.parentElement!.offsetLeft - (port.clientWidth - 80) / 2
  }
  cardFile = null
  const shareButton = screenEl.querySelector<HTMLButtonElement>('[data-act="share"]')
  if (shareButton && r) {
    // Prepare the file before the tap so native sharing retains the user activation.
    shareButton.disabled = true
    void shareCard(r, p.settings.marks)
      .then((file) => {
        if (shareButton.isConnected) cardFile = file
      })
      .catch(() => {})
      .finally(() => {
        shareButton.disabled = false
      })
  }
  if (screen === 'clear') countRewards(screenEl, p.settings.speed)
  heatGlow(screen === 'play' || screen === 'tutorial' ? r!.combo : 0)
  const el = document.querySelector<HTMLCanvasElement>('#board')
  if (el && r) {
    const hint = screen === 'trial' ? save.modes.trial?.hint : undefined
    const hintCells = hint !== undefined && r.tray[0] ? evaluate(r, r.tray[0], hint % boardWidth(r), Math.floor(hint / boardWidth(r))).drop : []
    board = new Board(
      el,
      r,
      p.theme,
      p.settings.marks,
      screen === 'tutorial' ? lessonDrops[lessonStep] : hintCells,
      p.sky.material,
    )
    if (hintCells.length) screenEl.querySelector('#hint')!.textContent = tr('hintShown')
  }
  if (selected >= 0) board?.select(r?.tray[selected] ?? undefined)
  if (selected >= 0) {
    const choice = screenEl.querySelector('[data-tile="' + selected + '"]')
    choice?.classList.add('chosen')
    choice?.setAttribute('aria-pressed', 'true')
  }
  document.querySelector('#update')!.innerHTML = pendingUpdate ? btn('update', tr('updated'), 'pill') : ''
  contextTip()
  showHudTips()
  if (screen === 'home' && welcome) showWelcome()
  maybeInstall()
}
let hudTipClock: ReturnType<typeof setTimeout> | undefined
let hudTipStart = -Infinity
const hudLegend = [
  ['target', 'score'],
  ['sand', 'moves'],
  ['fire', 'combo'],
  ['gem', 'relic'],
  ['flask', 'item'],
  ['journal', 'ledger'],
  ['flask', 'power'],
  ['mult', 'mult'],
  ['grid', 'tray'],
] as const
function showHudTips() {
  clearTimeout(hudTipClock)
  if (screen !== 'play' || modal) return
  if (!save.profile.tips.includes('hud')) {
    save.profile.tips.push('hud')
    persist()
    hudTipStart = performance.now()
  }
  const elapsed = performance.now() - hudTipStart
  const entry = hudLegend[Math.floor(elapsed / 1000)]
  const holder = screenEl.querySelector('.gamebottom h2')
  if (!holder) return
  holder.querySelector('.hud-legend')?.remove()
  if (entry) {
    holder.insertAdjacentHTML(
      'beforeend',
      '<span class="hud-legend">' + icon(entry[0], 15) + tr(entry[1]) + '</span>',
    )
    hudTipClock = setTimeout(showHudTips, 1000 - (elapsed % 1000) + 1)
  }
}
function routeGuide() {
  const r = save.run
  return (
    r?.round === 0 &&
    r.route.path.length === 1 &&
    (save.visits.awaitingFirstMap || r.firstRun) &&
    !save.profile.tips.includes('route')
  )
}
function learnRoute() {
  if (!routeGuide()) return
  save.visits.awaitingFirstMap = false
  save.profile.tips.push('route')
  screenEl.querySelector('.route-guide')?.remove()
  persist()
}
function heatGlow(combo: number) {
  synth.combo = combo
  const intensity = Math.min(8, Math.max(0, combo - 1))
  app.style.setProperty('--aura', String(intensity ? 0.23 + intensity * 0.07 : 0))
  app.style.setProperty('--bubbling', 19 / (1 + intensity * 0.53) + 's')
}
function contextTip() {
  const r = save.run
  if (!r || modal) return
  if (screen === 'shop' && !save.profile.tips.includes('shop')) {
    save.profile.tips.push('shop')
    persist()
    sheet(
      tr('hintShop'),
      labelled(stall(), tr('hintShop'), 'detail-art') + '<p>' + tr('hintShopBody') + '</p>',
      btn('close', tr('gotIt'), 'primary'),
      'shop',
    )
  }
}
type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let installEvent: InstallEvent | undefined
let installed = false
const iosSafari = () =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  /Safari/.test(navigator.userAgent) &&
  !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent)
function maybeInstall() {
  if (
    !['home', 'clear', 'route'].includes(screen) ||
    modal ||
    installed ||
    document.hidden ||
    screenEl.querySelector('.welcome-back') ||
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    !installDue(save, Date.now())
  )
    return
  const ios = iosSafari()
  if (!ios && (!installEvent || !/Android/i.test(navigator.userAgent))) return
  if (screen === 'clear' && document.querySelector('.reward-flight')) {
    setTimeout(maybeInstall, 700 / save.profile.settings.speed)
    return
  }
  sheet(
    tr('installTitle'),
    installArt(ios),
    ios ? btn('close', tr('gotIt'), 'primary') : btn('install', tr('installAction'), 'primary'),
    'grid',
  )
}
window.addEventListener('beforeinstallprompt', (event) => {
  if (!/Android/i.test(navigator.userAgent)) return
  event.preventDefault()
  installEvent = event as InstallEvent
  maybeInstall()
})
window.addEventListener('appinstalled', () => {
  installed = true
  installEvent = undefined
  if (overlay.querySelector('.install-art')) close()
})
function showWelcome() {
  welcome = false
  const el = document.createElement('div')
  const p = save.profile,
    ready = claimableDust(p.daily)
  el.className = 'welcome-back'
  el.setAttribute('role', 'status')
  el.innerHTML =
    icon('gemdust', 24) +
    '<div><b>' +
    tr('welcomeBack') +
    '</b><small>' +
    tr('dustToday').replace('{n}', fmt(loginRewards[(p.login.streak - 1) % 7])) +
    ' · ' +
    tr('dustReady').replace('{n}', fmt(ready)) +
    '</small></div>'
  screenEl.querySelector('.studio .art-panel')?.append(el)
  setTimeout(() => {
    el.remove()
    maybeInstall()
  }, 6000)
}
function startTraining(step = 0) {
  lessonStep = step
  training = lesson(step, training)
  go('tutorial')
}
function nextLesson() {
  if (lessonStep < 2) startTraining(lessonStep + 1)
  else afterLesson()
}
function afterLesson() {
  close()
  save.profile.tutorial = true
  persist()
  training = null
  if (lessonBack) {
    lessonBack = false
    go('settings')
  } else if (daily) begin(dayKey(), 'departure')
  else {
    hero = 0
    heat = 0
    begin(dayKey(), 'departure')
  }
}
function launch(isDaily: boolean, force = false) {
  daily = isDaily
  hero = save.profile.preferredHero ?? 0
  lessonBack = false
  if (save.run && !force) {
    sheet(
      tr('newRun'),
      '<p>' + tr('discard') + '</p>',
      btn('replace', tr('confirm'), 'primary') + btn('close', tr('cancel'), 'textbtn'),
    )
    return
  }
  if (!save.profile.tutorial) startTraining()
  else if (save.visits.awaitingFirstMap) begin(dayKey(), 'quick')
  else if (daily) begin()
  else go('choose')
}
function begin(dailyDate = dayKey(), opening: 'map' | 'quick' | 'departure' = 'map') {
  const p = save.profile,
    seed = crypto.getRandomValues(new Uint32Array(1))[0]
  if (!daily) p.preferredHero = hero
  save.recordAtStart = p.stats.best
  save.run = newRun(seed, alchemists[hero], heat, daily ? dailyDate : '', poolFor(p), p.stats.runs === 0, weekly(daily ? dailyDate : dayKey()))
  save.undo = null
  save.undoProfile = null
  save.prior = null
  save.awarded = false
  save.sandEarned = 0
  save.unlocks = []
  if (opening === 'departure') save.visits.awaitingFirstMap = true
  if (opening !== 'map') chooseNode(save.run, save.run.route.rows[0].indexOf('small'))
  track()
  if (opening === 'departure') {
    synth.play('win')
    go('departure')
    setTimeout(() => { if (screen === 'departure') phase() }, 1500)
  } else phase()
}
function invalidateUndo() {
  save.undo = null
  save.undoProfile = null
}
function undo() {
  const r = save.run!,
    old = restoreSand(r, save.undo)
  if (!old || !save.undoProfile) {
    notify(tr('unavailable'))
    return
  }
  pulsePotion(screenEl, r.items.indexOf('sand'), save.profile.settings.speed)
  const current = save.profile
  const prefs = current.settings
  save.profile = save.undoProfile
  save.profile.settings = prefs
  save.profile.tips = current.tips
  save.profile.seals = current.seals
  if (r.endless) save.sandEarned -= Math.max(0, (r.paidStageDust ?? 0) - (old.paidStageDust ?? 0))
  save.run = old
  save.prior = metrics(old)
  save.awarded = old.endless
  if (!save.awarded) save.sandEarned = 0
  save.unlocks = save.unlocks.filter((k) =>
    k[0] === 'a'
      ? save.profile.achievements.includes(+k.slice(1))
      : save.profile.heroes.includes(+k.slice(1)),
  )
  invalidateUndo()
  track()
  phase()
}
function pause() {
  if (screen === 'tutorial') return
  sheet(
    tr('paused'),
    '<p>' + tr(saveError ? 'saveFail' : 'saved') + '</p>',
    btn('close', tr('continue'), 'primary') +
      btn('settings', tr('settings'), 'btn') +
      btn('home', tr('home'), 'textbtn'),
    'pause',
  )
}
function itemInfo(i: number) {
  const r = getRun()!,
    item = r.items[i]
  if (!item) {
    sheet(tr('item'), '<p>' + tr('emptyItem') + '</p>')
    return
  }
  const first = !save.profile.tips.includes('potion')
  if (first) {
    save.profile.tips.push('potion')
    screenEl.querySelector('.discover-potion')?.classList.remove('discover-potion')
    persist()
  }
  const entry = potionText[potions.indexOf(item)]
  sheet(
    first ? tr('hintPotion') + ' · ' + txt(entry) : txt(entry),
    labelled(specimen('potion', potions.indexOf(item), 90), txt(entry), 'detail-art') +
      '<p>' +
      txt(entry, true) +
      '</p>',
    item === 'phoenix'
      ? v.tag('leaf', tr('auto'))
      : btn('useItem', tr('use'), 'primary', i, item === 'sand' && !save.undo),
    'flask',
  )
}
function relicInfo(i: number) {
  const r = getRun()!,
    it = r.relics[i]
  if (!it) {
    sheet(tr('relic'), '<p>' + tr('emptyRelic') + '</p>')
    return
  }
  sheet(
    txt(relicText[it.id]),
    vista(relicArt(it.id, 106), '#d5bb8c') +
      labelled(relicRecipe(it.id), txt(relicText[it.id], true)) +
      v.tag('gem', set('rarity', relics[it.id].rarity)) +
      (relicTheme(it.id) ? v.tag('star', relicTheme(it.id)) : '') +
      '<p>' +
      txt(relicText[it.id], true) +
      '</p>' +
      (relicTheme(it.id) ? '<p>' + tr('setInfo') + '</p>' : '') +
      (it.temporary ? v.tag('clock', tr('temp')) : ''),
    r.phase === 'shop' && !it.temporary
      ? btn('sell', tr('sell') + ' · ' + Math.floor(it.paid / 2) + ' ' + tr('gold'), 'btn', i)
      : '',
    relicIcon(it.id),
  )
}
function targeted(i: number) {
  const r = getRun()!
  if (useItem(r, aim, i)) {
    pulsePotion(screenEl, aim, save.profile.settings.speed)
    invalidateUndo()
    aim = -1
    synth.play('clear')
    track()
    phase()
  } else notify(tr('noTarget'))
}
function purchase(target?: number) {
  const r = save.run!
  const o = r.shop[shopIndex]
  const source = screenEl
    .querySelector<HTMLElement>('[data-act="offer"][data-n="' + shopIndex + '"]')
    ?.getBoundingClientRect()
  if (!buy(r, shopIndex, target)) {
    notify(tr('unavailable'))
    return
  }
  invalidateUndo()
  synth.play('coin')
  track()
  close()
  drawUI()
  if (source) animatePurchase(screenEl, source, o, r.relics.length - 1)
}
function offer(i: number) {
  shopIndex = i
  const r = save.run!,
    o = r.shop[i]
  const full =
    (o.kind === 'potion' && r.items.length === 2) || (o.kind === 'relic' && r.relics.length >= slots(r))
  const label = full
    ? tr('full')
    : r.gold < o.cost
      ? tr('noGold')
      : tr('buy') + ' · ' + o.cost + ' ' + tr('gold')
  sheet(
    v.offerName(o),
    gallery.offerBack(o),
    btn('buy', label, 'primary', i, full || r.gold < o.cost || (o.kind === 'remove' && r.deck.length <= 1)),
    'shop',
  )
}
function endSession() {
  save.run = null
  save.prior = null
  invalidateUndo()
  persist()
  go('home')
}
function toggleTile(i: number) {
  tapPreview = null
  board?.preview()
  const estimate = screenEl.querySelector('#estimate')
  if (estimate) estimate.textContent = ''
  selected = selected === i ? -1 : i
  for (const button of screenEl.querySelectorAll<HTMLElement>('[data-tile]')) {
    const chosen = Number(button.dataset.tile) === selected
    button.classList.toggle('chosen', chosen)
    button.setAttribute('aria-pressed', String(chosen))
  }
  board?.select(getRun()?.tray[selected] ?? undefined)
  screenEl.querySelector('#hint')!.textContent = selected >= 0 ? tr('firstTap') : ''
}
function tileInfo(i: number) {
  const r = getRun()!,
    t = r.tray[i]
  if (!t || !visible(r, i)) return
  if (aim >= 0 && onTray(r.items[aim])) {
    targeted(i)
    return
  }
  sheet(
    set('elements', t.element) + ' · ' + tr('piece'),
    '<div class="tilepreview">' +
      tileSvg(t, r.boss === 'mirror', save.profile.settings.marks, save.profile.sky.material) +
      '</div><p>' +
      v.tileDescription(t) +
      '</p>',
    btn('selectTile', tr('place'), 'primary', i) +
      (canTurn(r, t) ? btn('rotate', icon('rotate') + tr('rotate'), 'btn', i) : ''),
    'grid',
  )
}
function shareText() {
  const r = save.run!
  const floorProgress = Array.from(
    { length: 8 },
    (_, i) =>
      ['⬜', '🟦', '🟨', '🟩'][
        Math.max(
          0,
          Math.min(
            3,
            (r.endless || r.phase === 'won'
              ? 24
              : r.round +
                Number(
                  ['shop', 'reward'].includes(r.phase) || (r.phase === 'route' && r.route.path.length > 0),
                )) -
              i * 3,
          ),
        )
      ],
  ).join('')
  return (
    (r.daily ? tr('shareName') : tr('title')) +
    ' ' +
    (r.daily || dayKey()) +
    ' 🧪 ' +
    v.floor(r) +
    ' · ' +
    tr('best') +
    ' ' +
    fmt(r.best) +
    ' ' +
    floorProgress +
    ' ' +
    gameUrl
  )
}
async function copyScore() {
  const text = shareText()
  try {
    await navigator.clipboard.writeText(text)
    notify(tr('copied'))
  } catch {
    const field = document.createElement('textarea')
    field.readOnly = true
    field.id = 'sharetext'
    field.value = text
    field.setAttribute('aria-label', tr('copyResult'))
    const body = overlay.querySelector('.sheetbody')
    body?.querySelector('textarea')?.remove()
    body?.append(field)
    field.select()
  }
}
async function share() {
  const file = cardFile
  if (file) {
    try {
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: tr('title'), text: shareText() })
        return
      }
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
    }
  }
  if (file !== cardFile) return
  if (sharePreview) URL.revokeObjectURL(sharePreview)
  sharePreview = file ? URL.createObjectURL(file) : ''
  sheet(
    tr('share'),
    file
      ? '<img class="share-print" src="' +
          sharePreview +
          '" alt="' +
          tr('record') +
          '"><p class="save-print">' +
          tr('shareHold') +
          '</p>'
      : '',
    btn('copyScore', tr('copyResult'), 'primary'),
    'share',
  )
}
function action(a: string, n: number) {
  const r = getRun(),
    p = save.profile
  switch (a) {
    case 'road':
      starFocus = nextTier(p)
      received = false
      go('road')
      break
    case 'weekly':
    case 'runWeek':
    case 'stamp': {
      const m = a === 'stamp' ? mutations[n] : a === 'runWeek' ? r?.mutation : weekly()
      if (m) sheet(skyEvents[m][v.lng], eventDetail(p, m), '', 'star')
      break
    }
    case 'starHelp':
      sheet(word('road'), '<p>' + word('earn') + '</p><p>' + word('repeat') + '</p>', '', 'star')
      break
    case 'starPrev':
    case 'starNext':
    case 'starFocus':
      starFocus = Math.min(39, Math.max(0, a === 'starFocus' ? n : starFocus + (a === 'starNext' ? 1 : -1)))
      received = false
      drawUI()
      break
    case 'starClaim':
      received = claimStar(p, n, displayedSeason)
      if (received) {
        if (save.undoProfile && !claimStar(save.undoProfile, n, displayedSeason)) invalidateUndo()
        persist()
        synth.play('win')
      }
      drawUI()
      break
    case 'lookGroup':
      lookFocus = starts[n] + equipped(p)[n]
      drawUI()
      break
    case 'lookFocus':
      lookFocus = n
      drawUI()
      break
    case 'wearLook': {
      const via = source(n, p.sky.season)
      if (!hasLook(p, n) && via.kind === 'star') {
        starFocus = via.value - 1
        received = false
        go('road')
      } else if (!hasLook(p, n) && via.kind === 'award') {
        const d = wallDetail('awards', save, 0, via.value)
        sheet(d.title, d.art + '<p>' + d.body + '</p>', '', 'award')
      } else if (equipLook(p, n)) {
        if (save.undoProfile && !equipLook(save.undoProfile, n)) invalidateUndo()
        persist()
        drawUI()
      }
      break
    }
    case 'titles':
      sheet(word('title'), titleShelf(p), '', 'award')
      break
    case 'wearTitle':
      if (p.sky.titles.includes(n)) {
        p.sky.title = n
        if (save.undoProfile) save.undoProfile.sky.title = n
        persist()
      }
      close()
      drawUI()
      break
    case 'trials':
      go('trials')
      break
    case 'chapterNext':
    case 'chapterPrev':
      chapter = (chapter + (a === 'chapterNext' ? 1 : chapters.length - 1)) % chapters.length
      drawUI()
      break
    case 'openTrial':
    case 'trialReset': {
      const id = a === 'trialReset' ? save.modes.trial!.id : n
      const t = trialCatalog[id]
      if (a === 'trialReset' || save.modes.trial?.id !== id) save.modes.trial = { id, moves: [] }
      chapter = Math.floor(id / 10)
      trialRun = save.modes.trial!.moves.length ? replayTrial(t, save.modes.trial!.moves) : openTrial(t)
      persist()
      go('trial')
      break
    }
    case 'trialGuide':
      sheet(tr('trials'), '<p>' + tr('trialHelp') + '</p><p>' + tr('hintHelp') + '</p>', '', 'compass')
      break
    case 'modeInfo':
      sheet(
        tr(screen === 'trial' ? 'trials' : 'zen'),
        screen === 'trial'
          ? trialRules(currentTrial()) + '<p>' + tr('hintHelp') + '</p>'
          : '<p>' + tr('zenHelp') + '</p>',
      )
      break
    case 'trialHint': {
      const attempt = save.modes.trial!
      if (attempt.hint === undefined) {
        const t = currentTrial()
        const cell = attempt.moves.every((c, i) => c === t.solution[i])
          ? t.solution[r!.turn]
          : solveTrial(t, r!)?.[0]
        if (cell === undefined) {
          notify(tr('deadPath'))
          break
        }
        const ticketsBefore = p.sky.tickets
        const sandBefore = p.sand
        if (!spendHint(save.modes, p, dayKey())) {
          notify(tr('noDust'))
          break
        }
        if (save.undoProfile && ticketsBefore !== p.sky.tickets) save.undoProfile.sky.tickets = p.sky.tickets
        if (save.undoProfile && p.sand !== sandBefore) {
          if (save.undoProfile.sand > 0) save.undoProfile.sand--
          else invalidateUndo()
        }
        attempt.hint = cell
        persist()
      }
      selected = 0
      drawUI()
      break
    }
    case 'zen':
      save.modes.zen ??= newZen(crypto.getRandomValues(new Uint32Array(1))[0])
      persist()
      go('zen')
      break
    case 'zenSummary':
      sheet(
        tr('zenRecord'),
        v.row(tr('peakCombo'), fmt(r!.maxCombo)) + v.row(tr('lineTotal'), fmt(r!.lines)),
        btn('close', tr('continue'), 'primary') + btn('zenEnd', tr('zenFinish'), 'textbtn'),
        'moon',
      )
      break
    case 'zenEnd':
      save.modes.zen = null
      persist()
      go('home')
      break
    case 'backup':
      sheet(
        tr('backup'),
        '<p>' + tr('backupConfirm') + '</p>',
        btn('restoreBackup', tr('confirm'), 'primary') + btn('close', tr('cancel'), 'textbtn'),
      )
      break
    case 'restoreBackup': {
      const restored = journal.restore()
      if (!restored) {
        notify(tr('saveFail'))
        break
      }
      save = restored
      hero = save.profile.preferredHero ?? 0
      chapter = Math.floor((save.modes.trial?.id ?? 0) / 10)
      trialRun = null
      previous = 'home'
      go('home')
      notify(tr('restored'))
      break
    }
    case 'close':
      close()
      break
    case 'new':
      launch(false)
      break
    case 'daily':
      launch(true)
      break
    case 'replace':
      launch(daily, true)
      break
    case 'resume':
      phase()
      break
    case 'home':
      go('home')
      break
    case 'back':
      go(screen === 'trial' ? 'trials' : screen === 'settings' || screen === 'bag' ? previous : 'home')
      break
    case 'looks':
      lookFocus = p.sky.material
      go('looks')
      break
    case 'tasks':
    case 'codex':
    case 'awards':
    case 'stats':
      wallPage = 0
      go(a)
      break
    case 'settings':
      previous = screen
      go('settings')
      break
    case 'learn':
      lessonBack = true
      startTraining()
      break
    case 'skip':
      afterLesson()
      break
    case 'lessonNext':
      nextLesson()
      break
    case 'hero': {
      const direction = (n - hero + alchemists.length) % alchemists.length === 1 ? 1 : -1
      const fromKey = document.activeElement?.getAttribute('data-act') === 'hero'
      hero = n
      if (p.heroes.includes(n)) {
        p.preferredHero = n
        persist()
      }
      drawUI()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        screenEl.querySelector('.portrait-landscape .figure')?.animate(
          [
            { transform: 'translateX(' + direction * 16 + '%)', opacity: 0.28 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 220, easing: 'ease-out' },
        )
      }
      if (fromKey) {
        const next = (n + direction + alchemists.length) % alchemists.length
        screenEl
          .querySelector<HTMLElement>('[data-act="hero"][data-n="' + next + '"]')
          ?.focus({ preventScroll: true })
      }
      break
    }
    case 'heat':
      heat = Math.min(p.heat, Math.max(0, heat + n))
      drawUI()
      break
    case 'continueClear':
      if (r?.clearPending) {
        delete r.clearPending
        persist()
        phase()
      }
      break
    case 'ratingInfo':
      sheet(tr('grade'), '<p>' + tr('grading') + '</p>', '', 'award')
      break
    case 'loginInfo':
      sheet(
        tr('loginTrack'),
        '<p>' +
          tr('streak').replace('{n}', fmt(p.login.streak)) +
          ' · ' +
          tr('loginGift').replace('{n}', fmt(loginRewards[(p.login.streak - 1) % 7])) +
          '</p><p>' +
          tr('loginHelp') +
          '</p>',
        '',
        'gemdust',
      )
      break
    case 'stageRule':
      if (r!.boss === 'picky')
        sheet(
          txt(bossText[3]),
          vista(keeperArt(3, 120), '#d6a294') +
            v.tag(['fire', 'drop', 'leaf', 'metal'][r!.picky], set('elements', r!.picky)) +
            '<p>' +
            txt(bossText[3], true) +
            '</p>',
        )
      else if (r!.boss) action('forecast', bosses.indexOf(r!.boss))
      else sheet(tr('recipe'), '<p>' + tr('normal') + '</p>')
      break
    case 'dailyRule':
      sheet(tr('dailyRules'), '<p>' + set('rule', r!.rule) + '</p>', '', 'moon')
      break
    case 'heatInfo':
      sheet(tr('heat'), '<p>' + set('heat', heat) + '</p><p>' + tr('heatHint') + '</p>', '', 'fire')
      break
    case 'masterInfo':
      if (!p.heroes.includes(hero)) {
        action('heroInfo', hero)
        break
      }
      sheet(tr('mastery'), v.masteryCard(save, hero, true), '', 'award')
      break
    case 'stockBag':
      sheet(
        tr('bag'),
        r!.items
          .map((item) =>
            labelled(specimen('potion', potions.indexOf(item), 40), txt(potionText[potions.indexOf(item)])),
          )
          .join('') + v.pouch(r!, '', p.settings.marks, -1, p.sky.material),
      )
      break
    case 'resultInfo':
      sheet(
        tr('record'),
        v.tag('compass', v.floor(r!) + ' · ' + stageName(r!)) +
          (r!.phase === 'lost'
            ? v.tag('pot', tr(r!.endReason === 'full' ? 'defeatFull' : 'defeatSteps'))
            : '') +
          v.row(tr('total'), fmt(r!.total)) +
          v.row(tr('sand'), '+' + fmt(save.sandEarned)) +
          (r!.daily ? v.row(tr('dailyBest'), fmt(p.daily.best)) : '') +
          (r!.endless
            ? v.row(
                tr('endDepth'),
                fmt(endlessFloor(r!)) + ' · ' + tr('oldRecord') + ' ' + fmt(r!.previousEndless.floor),
              ) +
              v.row(
                tr('endPoints'),
                fmt(endlessScore(r!)) + ' · ' + tr('oldRecord') + ' ' + fmt(r!.previousEndless.score),
              )
            : '') +
          v.masteryCard(save, alchemists.indexOf(r!.hero)) +
          (save.unlocks.length
            ? '<h3>' +
              tr('newUnlock') +
              '</h3>' +
              save.unlocks
                .map((k) =>
                  v.tag(
                    k[0] === 'a' ? 'award' : 'flask',
                    k[0] === 'a' ? set('achievement', +k.slice(1)) : txt(heroText[+k.slice(1)]),
                  ),
                )
                .join('')
            : ''),
      )
      break
    case 'wallPage':
      wallPage = n
      drawUI()
      break
    case 'codexPrize':
      sheet(tr('progressInfo'), '<p>' + prizeText(save, tab) + '</p>', '', 'award')
      break
    case 'codexInfo':
    case 'awardInfo':
    case 'missionInfo': {
      const d = wallDetail(screen, save, tab, n)
      sheet(
        d.title,
        labelled(d.art, d.title, 'detail-art ' + (d.known ? '' : 'silhouette')) + '<p>' + d.body + '</p>',
        d.actions,
      )
      break
    }
    case 'inspectGift':
      sheet(
        txt(relicText[n]),
        vista(relicArt(n, 108), '#dec188') +
          v.tag('gem', set('rarity', relics[n].rarity)) +
          (relicTheme(n) ? v.tag('star', relicTheme(n)) : '') +
          '<p>' +
          txt(relicText[n], true) +
          '</p>',
        btn('gift', tr('enlist'), 'primary', n),
        relicIcon(n),
      )
      break
    case 'inspectDeal': {
      const index = r!.route.event,
        e = encounters[index]
      sheet(
        e[v.lng],
        vista(eventArt(index, 110), '#c8a6d9') + '<p>' + e[v.lng + 2] + '</p><p>' + e[v.lng + 4] + '</p>',
        btn('bargain', tr('offerDeal'), 'primary', 0, events[index].available?.(r!) === false),
        'omen',
      )
      break
    }
    case 'mapLegend': {
      const kind = r!.route.rows[Math.floor(n / 3)][n % 3]
      if (kind === 'boss') action('forecast', bosses.indexOf(r!.order[Math.floor(r!.round / 3) % 8]))
      else
        sheet(
          txt(nodeText[kind]),
          vista(landmarkArt(kind, 110), '#9dc9b6') + '<p>' + txt(nodeText[kind], true) + '</p>',
        )
      break
    }
    case 'forecast':
      sheet(txt(bossText[n]), vista(keeperArt(n, 126), '#d6a294') + '<p>' + txt(bossText[n], true) + '</p>')
      break
    case 'stopInfo': {
      const k = r!.route.rows[r!.route.path.length][n]
      sheet(txt(nodeText[k]), vista(landmarkArt(k, 110), '#9dc9b6') + '<p>' + txt(nodeText[k], true) + '</p>')
      break
    }
    case 'heroInfo':
      sheet(
        txt(heroText[n]),
        vista(
          p.heroes.includes(n) ? heroArt(n, 120) : '<span class="silhouette">' + heroArt(n, 120) + '</span>',
          '#b3cfb2',
        ) +
          '<p>' +
          txt(heroText[n], true) +
          '</p><p>' +
          tr('masterInfo') +
          '</p>' +
          (!p.heroes.includes(n) ? v.tag('lock', set('unlock', n)) : ''),
        '',
        'flask',
      )
      break
    case 'setInfo':
      sheet(
        tr('resonance'),
        '<div class="element-sets">' +
          setCounts(r!)
            .map(
              (count, e) =>
                '<div>' +
                v.tag(
                  ['fire', 'drop', 'leaf', 'coin'][e],
                  set('elements', e) + ' ' + Math.min(3, count) + '/3',
                ) +
                '<div>' +
                themesByElement[e]
                  .map(
                    (id) =>
                      '<span class="' +
                      (r!.relics.some((it) => it.id === id) ? 'lit' : '') +
                      '">' +
                      relicArt(id, 28) +
                      '</span>',
                  )
                  .join('') +
                '</div></div>',
            )
            .join('') +
          '</div><p>' +
          tr('setInfo') +
          '</p>',
      )
      break
    case 'wearSeal':
      if (n >= 1 && n <= masteryLevel(p.mastery[hero])) {
        p.seals[hero] = n
        persist()
        drawUI()
        action('masterInfo', 0)
      }
      break
    case 'focusNode':
      learnRoute()
      if (r && ordinary(r.route.rows[r.route.path.length]?.[n])) {
        action('travel', n)
        break
      }
      mapFocus = n
      drawUI()
      screenEl
        .querySelector<HTMLElement>('[data-act="focusNode"][data-n="' + n + '"]')
        ?.focus({ preventScroll: true })
      break
    case 'travel':
      if (r && chooseNode(r, n)) {
        invalidateUndo()
        track()
        phase()
      }
      break
    case 'gift':
      if (!r || r.phase !== 'reward') break
      if (n >= 0 && r.relics.length >= slots(r)) {
        pendingGift = n
        sheet(
          tr('replaceRelic'),
          r.relics
            .map((it, i) => btn('swapGift', v.badge(relicIcon(it.id)) + txt(relicText[it.id]), 'entry', i))
            .join(''),
        )
      } else if (collect(r, n)) {
        synth.play('coin')
        track()
        phase()
      }
      break
    case 'swapGift':
      if (r && collect(r, pendingGift, n)) {
        synth.play('coin')
        track()
        phase()
      }
      break
    case 'bargain':
      if (r && eventChoice(r, n)) {
        track()
        phase()
      }
      break
    case 'campEtch': {
      const entry = enchantText[enchants.indexOf(r!.route.enchant)]
      sheet(
        txt(entry),
        '<p>' + txt(entry, true) + '</p>' + v.pouch(r!, 'etchTarget', p.settings.marks, -1, p.sky.material),
      )
      break
    }
    case 'campCut':
      sheet(tr('campCut'), v.pouch(r!, 'cutFirst', p.settings.marks, -1, p.sky.material))
      break
    case 'cutFirst':
      firstCut = n
      sheet(tr('campSecond'), v.pouch(r!, 'cutSecond', p.settings.marks, n, p.sky.material))
      break
    case 'cutSecond':
    case 'etchTarget':
      if (r && camp(r, a === 'cutSecond' ? [firstCut, n] : [n])) {
        synth.play('clear')
        track()
        phase()
      }
      break
    case 'start':
      begin()
      break
    case 'enter':
      r!.phase = 'play'
      track()
      if (r!.boss) synth.play('boss')
      phase()
      break
    case 'pause':
      pause()
      break
    case 'bag':
      previous = screen
      go('bag')
      break
    case 'pouchInfo': {
      const piece = r!.deck.find((t) => t.id === n)!
      sheet(
        tr('piece'),
        '<div class="tilepreview">' +
          tileSvg({ ...piece, spin: 0 }, false, p.settings.marks, p.sky.material) +
          '</div><p>' +
          set('elements', piece.element) +
          (piece.enchant ? ' · ' + txt(enchantText[enchants.indexOf(piece.enchant)], true) : '') +
          '</p>',
      )
      break
    }
    case 'relic':
      relicInfo(n)
      break
    case 'potion':
      itemInfo(n)
      break
    case 'useItem': {
      const it = r!.items[n]
      if (it === 'sand') {
        undo()
        break
      }
      close()
      aim = n
      selected = -1
      if (it === 'redraw' || it === 'hour' || it === 'prism') targeted(0)
      else drawUI()
      break
    }
    case 'selectTile':
      close()
      selected = n
      drawUI()
      break
    case 'rotate':
      rotate(r!, n)
      normalizeMist(r!)
      if (screen !== 'tutorial') track()
      close()
      drawUI()
      break
    case 'blocked':
      sheet(
        tr('defeatFull'),
        '<p>' + tr('blocked') + '</p>',
        btn('close', tr('continue'), 'primary') + btn('giveUp', tr('endRun'), 'textbtn'),
        'pot',
      )
      break
    case 'giveUp':
      if (r && !anyMove(r)) {
        r.phase = 'lost'
        r.endReason = 'full'
        track()
        phase()
      }
      break
    case 'offer':
      offer(n)
      break
    case 'reroll':
      if (rollShop(r!)) {
        invalidateUndo()
        track()
        drawUI()
      }
      break
    case 'buy': {
      const o = r!.shop[shopIndex]
      if (o.kind === 'enchant' || o.kind === 'remove')
        sheet(tr('pickPiece'), v.pouch(r!, 'buyTarget', p.settings.marks, -1, p.sky.material))
      else purchase()
      break
    }
    case 'buyTarget':
      purchase(n)
      break
    case 'sell':
      sheet(
        tr('sell'),
        '<p>' + tr('sellConfirm') + '</p>',
        btn('confirmSell', tr('confirm'), 'primary', n) + btn('close', tr('cancel'), 'textbtn'),
      )
      break
    case 'confirmSell':
      sell(r!, n)
      invalidateUndo()
      track()
      close()
      drawUI()
      break
    case 'undo':
      undo()
      break
    case 'next':
    case 'endless':
      if (a === 'endless') r!.previousEndless = { ...p.endless }
      advance(r!)
      invalidateUndo()
      track()
      phase()
      break
    case 'retry':
      hero = alchemists.indexOf(r!.hero)
      heat = r!.heat
      daily = !!r!.daily
      begin(r!.daily, 'quick')
      break
    case 'finish':
      endSession()
      break
    case 'copyScore':
      void copyScore()
      break
    case 'share':
      void share()
      break
    case 'claim':
      close()
      if (claim(p, n)) invalidateUndo()
      persist()
      drawUI()
      break
    case 'tab':
      wallPage = 0
      tab = n
      drawUI()
      break
    case 'speed':
      p.settings.speed = p.settings.speed === 1 ? 2 : p.settings.speed === 2 ? 4 : 1
      persist()
      drawUI()
      break
    case 'lang':
      p.settings.language = p.settings.language === 'zh' ? 'en' : 'zh'
      persist()
      drawUI()
      break
    case 'haptic':
      p.settings.vibration = !p.settings.vibration
      persist()
      drawUI()
      break
    case 'reducedMotion':
      p.settings.reducedMotion = !p.settings.reducedMotion
      persist()
      drawUI()
      break
    case 'marks':
      p.settings.marks = !p.settings.marks
      persist()
      drawUI()
      break
    case 'install': {
      const invitation = installEvent
      installEvent = undefined
      close()
      if (invitation)
        void invitation
          .prompt()
          .then(() => invitation.userChoice)
          .catch(() => {})
      break
    }
    case 'update':
      persist()
      pendingUpdate?.postMessage('activate')
      break
  }
}
function dropAt(index: number, x: number, y: number) {
  const r = getRun()!,
    t = r.tray[index]
  if (!t || !legal(r, t, x, y)) {
    notify(tr('invalid'))
    return false
  }
  screenEl.querySelector('#estimate')!.textContent = ''
  const before = r.board.slice(),
    oldScore = r.score,
    oldCombo = r.combo,
    tut = screen === 'tutorial'
  if (screen === 'trial' || screen === 'zen') {
    const width = boardWidth(r)
    const zen = screen === 'zen'
    const calm = zen ? zenMove(r, index, x, y) : null
    const res = zen ? calm!.res : trialMove(currentTrial(), r, y * width + x)!
    earnLight(save.profile.sky, 1, res.lines.length)
    if (save.undoProfile) earnLight(save.undoProfile.sky, 1, res.lines.length)
    if (!zen) {
      const attempt = save.modes.trial!
      attempt.moves.push(y * width + x)
      delete attempt.hint
      save.modes.stars[attempt.id] = Math.max(save.modes.stars[attempt.id], trialStars(currentTrial(), r))
    }
    persist()
    selected = -1
    for (const i of res.drop) before[i] = { ...t, piece: t.id, born: r.turn - 1 }
    const reduced =
      save.profile.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reduced ? 30 : zen ? 850 : 330
    synth.play(zen ? 'rest' : res.lines.length ? 'clear' : 'place', r.combo)
    if (calm?.released.length) notify(tr('zenRest'))
    board!.preview()
    board!.effect(
      calm?.released.length ? { ...res, removed: [...res.removed, ...calm.released] } : res,
      before,
      duration,
      zen,
    )
    const finish = () => {
      clearTimeout(clock)
      anim = null
      drawUI()
    }
    const clock = setTimeout(finish, duration)
    anim = { end: finish }
    return true
  }
  if (tut && y * 8 + x !== lessonDrops[lessonStep][0]) {
    notify(tr('aimGap'))
    return false
  }
  if (!tut) {
    save.undo = structuredClone(r)
    save.undoProfile = structuredClone(save.profile)
  }
  const feather = r.items.indexOf('phoenix')
  const res = place(r, index, x, y)
  if (!res) return false
  if (feather >= 0 && !r.items.includes('phoenix'))
    pulsePotion(screenEl, feather, save.profile.settings.speed)
  for (const i of res.drop) before[i] = { ...t, piece: t.id, born: r.turn - 1 }
  selected = -1
  aim = -1
  if (!tut) track()
  const used = screenEl.querySelector<HTMLElement>('[data-tile="' + index + '"]')!
  used.replaceChildren()
  used.classList.add('empty')
  used.classList.remove('chosen')
  heatGlow(r.combo)
  anim = brew(
    screenEl,
    board!,
    synth,
    r,
    res,
    before,
    oldScore,
    oldCombo,
    save.profile.settings.speed,
    save.profile.settings.vibration,
    () => {
      anim = null
      if (tut) nextLesson()
      else {
        if (r.phase === 'lost') synth.play('lose')
        phase()
      }
    },
  )
  return true
}
type Drag = {
  id: number
  index: number
  sx: number
  sy: number
  moved: boolean
  ghost: HTMLElement | null
  button: HTMLElement
  x: number
  y: number
}
let drag: Drag | null = null
let consumedGesture = false
let hold: ReturnType<typeof setTimeout> | undefined
let nodePress: { id: number; x: number; y: number; clock: ReturnType<typeof setTimeout> } | undefined
function releaseNode() {
  clearTimeout(nodePress?.clock)
  nodePress = undefined
}
function stopDrag() {
  clearTimeout(hold)
  if (!drag) return
  drag.ghost?.remove()
  drag.button.classList.remove('dragging')
  drag = null
  board?.preview()
}
function project(e: PointerEvent, d: Drag) {
  const r = getRun()!,
    t = r.tray[d.index]!,
    s = form(t, r.boss === 'mirror'),
    box = board!.el.getBoundingClientRect(),
    width = boardWidth(r),
    cell = box.width / width
  const previousX = d.x,
    previousY = d.y
  const left = e.clientX - (s.w * cell) / 2,
    top = e.clientY - (1.5 + s.h) * cell
  d.x = Math.round((left - box.left) / cell)
  d.y = Math.round((top - box.top) / cell)
  // Clamp the grab offset at screen edges so the bottom and side cells remain reachable.
  if (e.clientX >= box.left - cell * 0.5 && e.clientX <= box.right + cell * 0.5)
    d.x = Math.min(width - s.w, Math.max(0, d.x))
  if (e.clientY >= box.bottom + 0.9 * cell && e.clientY <= box.bottom + 4 * cell)
    d.y = Math.min(
      width - s.h,
      Math.max(d.y, Math.round(((e.clientY - box.bottom - cell) * 0.7) / cell) + width - 1 - s.h),
    )
  if (d.ghost) {
    d.ghost.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)'
    d.ghost.style.width = cell * s.w + 'px'
    d.ghost.style.height = cell * s.h + 'px'
  }
  if (d.x === previousX && d.y === previousY) return
  const valid = legal(r, t, d.x, d.y)
  const est = document.querySelector<HTMLElement>('#estimate')!
  if (valid) {
    const res = evaluate(r, t, d.x, d.y)
    board!.preview(t, res)
    est.textContent = res.lines.length
      ? screen === 'zen'
        ? tr('lineTotal') + ' +' + res.lines.length
        : tr('lineScore') + ' +' + fmt(res.score)
      : ''
  } else {
    board!.preview()
    est.textContent = ''
  }
}
app.addEventListener('pointerdown', (e) => {
  consumedGesture = false
  synth.unlock()
  if (anim) {
    e.preventDefault()
    consumedGesture = true
    anim.end()
    return
  }
  if (modal || drag || e.button !== 0) return
  const node = (e.target as Element).closest<HTMLElement>('[data-act="focusNode"]')
  if (node && !nodePress) {
    const clock = setTimeout(() => {
      if (!node.isConnected || modal) return
      consumedGesture = true
      learnRoute()
      action('stopInfo', Number(node.dataset.n))
    }, 420)
    nodePress = { id: e.pointerId, x: e.clientX, y: e.clientY, clock }
    return
  }
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]')
  if (!el || !board || el.hasAttribute('disabled')) return
  const i = Number(el.dataset.tile)
  if (aim >= 0) {
    if (onTray(getRun()!.items[aim])) targeted(i)
    return
  }
  e.preventDefault()
  el.setPointerCapture(e.pointerId)
  drag = {
    id: e.pointerId,
    index: i,
    sx: e.clientX,
    sy: e.clientY,
    moved: false,
    ghost: null,
    button: el,
    x: -1,
    y: -1,
  }
  hold = setTimeout(() => {
    if (!drag || drag.moved) return
    consumedGesture = true
    stopDrag()
    tileInfo(i)
  }, 350)
})
app.addEventListener('contextmenu', (e) => {
  if ((e.target as Element).closest('[data-tile],.atlas-node')) e.preventDefault()
})
window.addEventListener('pointermove', (e) => {
  if (nodePress?.id === e.pointerId && Math.hypot(e.clientX - nodePress.x, e.clientY - nodePress.y) > 8)
    releaseNode()
  const d = drag
  if (!d || e.pointerId !== d.id || !board) return
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return
  if (!d.moved) {
    clearTimeout(hold)
    tapPreview = null
    d.moved = true
    board.select()
    d.ghost = document.createElement('div')
    d.ghost.className = 'ghost'
    d.ghost.innerHTML = d.button.innerHTML
    document.body.append(d.ghost)
    d.button.classList.add('dragging')
  }
  project(e, d)
})
window.addEventListener('pointerup', (e) => {
  if (nodePress?.id === e.pointerId) releaseNode()
  const d = drag
  if (!d || e.pointerId !== d.id) return
  consumedGesture = true
  if (!d.moved) {
    stopDrag()
    toggleTile(d.index)
    return
  }
  project(e, d)
  const r = getRun()!,
    t = r.tray[d.index]!
  const valid = legal(r, t, d.x, d.y)
  if (!valid && d.ghost) {
    const box = d.button.getBoundingClientRect(),
      g = d.ghost
    d.ghost = null
    const startTransform = g.style.transform
    const effect = g.animate(
      [
        { opacity: 0.8, transform: startTransform },
        {
          transform:
            'translate(' +
            (box.left + (box.width - g.offsetWidth) / 2) +
            'px,' +
            (box.top + (box.height - g.offsetHeight) / 2) +
            'px) scale(.15)',
          opacity: 0,
        },
      ],
      { duration: 180, easing: 'ease-out' },
    )
    effect.onfinish = () => g.remove()
  }
  stopDrag()
  document.querySelector('#estimate')!.textContent = ''
  if (valid) dropAt(d.index, d.x, d.y)
  else {
    board?.select(r.tray[selected] ?? undefined)
    notify(tr('invalid'))
  }
})
window.addEventListener('pointercancel', () => {
  releaseNode()
  stopDrag()
  board?.select(getRun()?.tray[selected] ?? undefined)
  const el = document.querySelector('#estimate')
  if (el) el.textContent = ''
})
app.addEventListener('click', (e) => {
  if (consumedGesture && e.detail !== 0) {
    consumedGesture = false
    return
  }
  const el = e.target as HTMLElement
  if (anim) {
    anim.end()
    return
  }
  const b = el.closest<HTMLElement>('[data-act]')
  if (b) {
    synth.unlock()
    synth.play('tap')
    action(b.dataset.act!, Number(b.dataset.n ?? 0))
    return
  }
  if (el.classList.contains('shade')) {
    close()
    return
  }
  if (el === board?.el) {
    const width = boardWidth(getRun()!)
    const rect = board.el.getBoundingClientRect(),
      x = Math.floor((width * (e.clientX - rect.left)) / rect.width),
      y = Math.floor((width * (e.clientY - rect.top)) / rect.height)
    if (aim >= 0) {
      targeted(y * width + x)
      return
    }
    const r = getRun(),
      piece = r?.tray[selected],
      hit = y * width + x
    if (r && piece) {
      if (tapPreview && (tapPreview.hit === hit || tapPreview.cells.includes(hit))) {
        const { x: left, y: top } = tapPreview
        board.preview()
        tapPreview = null
        dropAt(selected, left, top)
      } else {
        const lessonAnchor =
          screen === 'tutorial' && lessonDrops[lessonStep].includes(hit)
            ? lessonDrops[lessonStep][0]
            : undefined
        const pos =
          lessonAnchor === undefined
            ? nearestPlacement(r, piece, x, y)
            : { x: lessonAnchor % 8, y: lessonAnchor >> 3 }
        if (!pos) {
          notify(tr('invalid'))
          return
        }
        const res = evaluate(r, piece, pos.x, pos.y)
        tapPreview = { ...pos, hit, cells: res.drop }
        board.preview(piece, res)
        screenEl.querySelector('#estimate')!.textContent =
          screen === 'zen'
            ? res.lines.length
              ? tr('lineTotal') + ' +' + res.lines.length
              : ''
            : '+' + fmt(res.score)
        screenEl.querySelector('#hint')!.textContent = tr('confirmTap')
      }
    }
  }
  if (e.detail === 0 && el.closest('[data-tile]'))
    toggleTile(Number(el.closest<HTMLElement>('[data-tile]')!.dataset.tile))
})
app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement,
    k = el.dataset.range as 'sound' | 'music'
  if (k) {
    save.profile.settings[k] = Number(el.value) / 100
    synth[k] = save.profile.settings[k]
    persist()
  }
})
let swipeStart: { x: number; y: number } | null = null
screenEl.addEventListener('pointerdown', (e) => {
  if (screen === 'choose' && (e.target as Element).closest('.character-card')) {
    swipeStart = { x: e.clientX, y: e.clientY }
  }
})
screenEl.addEventListener('pointercancel', () => {
  swipeStart = null
})
window.addEventListener('pointerup', (e) => {
  const start = swipeStart
  swipeStart = null
  if (!start || screen !== 'choose' || modal) return
  const dx = e.clientX - start.x
  if (Math.abs(dx) >= 36 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - start.y)) {
    consumedGesture = true
    action('hero', (hero + (dx < 0 ? 1 : 7)) % 8)
    setTimeout(() => {
      consumedGesture = false
    }, 0)
  }
})
document.addEventListener('keydown', (e) => {
  if (!modal && screen === 'choose' && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault()
    action('hero', (hero + (e.key === 'ArrowRight' ? 1 : 7)) % 8)
  }
  if (e.key === 'Escape') {
    if (anim) anim.end()
    else if (modal) close()
    else if (screen === 'play') pause()
    else if (screen !== 'tutorial' && screen !== 'departure' && screen !== 'home') action('back', 0)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save.visits.lastActive = Date.now()
    stopDrag()
    anim?.end()
    synth.pause()
    persist()
    if (screen === 'play') pause()
  } else {
    welcome ||= welcomeDue(save, Date.now())
    save.visits.lastActive = Date.now()
    persist()
    if (save.profile.daily.day !== dayKey() || (screen === 'home' && welcome)) drawUI()
  }
})
function rollover() {
  const now = Date.now()
  setTimeout(
    () => {
      if (!document.hidden) {
        visit(save)
        persist()
        if (screen === 'home' || screen === 'tasks' || screen === 'road' || screen === 'looks') drawUI()
      }
      rollover()
    },
    Date.parse(dayKey(now) + 'T16:00:00Z') - now + 25,
  )
}
rollover()
window.addEventListener('pagehide', () => {
  if (!document.hidden) save.visits.lastActive = Date.now()
  persist()
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updated) location.reload()
  })
  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => {
      function ready() {
        if (reg.waiting && navigator.serviceWorker.controller) {
          pendingUpdate = reg.waiting
          updated = true
          document.querySelector('#update')!.innerHTML = btn('update', tr('updated'), 'pill')
        }
      }
      ready()
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', ready))
    })
    .catch(() => {})
}
persist()
drawUI()
if (journal.issue) notify(tr(journal.issue))
