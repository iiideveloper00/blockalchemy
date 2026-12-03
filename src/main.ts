import { activeAt, earn, phaseAt, reconcile, redeem, ruleFor, wearPrize, type Schedule } from './core/events/festival'
import { asset, canStartTrial, currentFestival, loadProgram, markerFor, programFor, published, scheduleForTrial, schedules, wordsFor } from './ui/eventCatalog'
import { pulse } from './ui/haptics'
import { clockFace, countdown, fw, tokenArt } from './ui/eventHome'
import { festivalView, loadFestivalView } from './screenModules'
import type { FestivalTab } from './ui/festival'
import { loadNewAlchemists } from './render/alchemists'
import { previewReadout } from './ui/heroBattle'
import { comboTier, highlights, type Highlight } from './core/replay'
import type { Scene } from './ui/cinema'
import { beginIntent, currentIntent, finishIntent, navigation, syncHistory } from './ui/navigation'
import { nextTier, word } from './ui/skyBadges'
import {
  app, screenEl, overlay, synth, save, replaceSave, journal, persist, saveError, notify,
  install, iosSafari, updateFestivals, loadWornPrograms, showWelcome, pendingUpdate, paintHome, appearance,
  companions, decorateHome, loadCompanions,
} from './workshop'
import { earnBond, equipFurnishing } from './core/workshop'
import { claimStar, earnLight, equipLook, equipped, hasLook, source, starts } from './core/progression'
import { mutations, weekly } from './core/calendar'
import { recordRank as appendRankAction, maxRankGap, RankOp, RANK_VERSION, type BoardKind } from './core/ranking'
import { skyEvents } from './i18n/progression'
import { chapters } from './i18n/modes'
import { installArt } from './ui/installArt'
import { completedMissions, installDue, welcomeDue } from './core/loop'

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
import { loadTrials, trialAt } from './ui/lazyTrials'
import { acceptRun, challengeUrl, cleanName, decodeChallenge, encodeChallenge, fromResult, LinkError,
  rememberChallenge, verifyHighlight, verifyTrial } from './core/challenge'
import { duelView, ghostHUD, historyView, letterView, overtake, type Letter } from './ui/challenge'
import { esc, iconControl, labelled } from './ui/controls'
import { nodeX, nodeY, siteColor, trail } from './render/atlas'
import './ui/pause.css'
import { setCounts, themesByElement } from './core/relics'
import { firstSage, fuse, paired, readyToFuse, recipes } from './core/fusion'
import { fw as fusionWord, fusionOrigin } from './ui/fusion'
import { chooseNode, nearestPlacement } from './core/game'
import { camp, collect, nodeKind, ordinary } from './core/route'
import {
  claim,
  discoverRecipe,
  loginRewards,
  lastHighlight,
  missionGoals,
  masteryLevel,
  endlessFloor,
  endlessScore,
  metrics,
  poolFor,
  seen,
  sync,
  visit,
} from './core/profile'
import { potionSlots, dailyHeroes, alchemists, boardWidth, bosses, dayKey, enchants, fuseLength, potions, type Run } from './core/model'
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
import { form } from './core/shapes'
import { relics } from './core/relics'
import { gameUrl } from './core/links'
import { icon } from './render/icons'
import { btn, fmt, set, tr, txt, lng, ib, type Screen } from './ui/common'
import { journey, progression, collection, modes, preferences, prepareAction } from './screenModules'

let welcome = false
const query = new URLSearchParams(location.search)
const twaLaunch = query.get('src') === 'twa' && document.referrer.startsWith('android-app://')
try {
  if (twaLaunch) sessionStorage.setItem('twa', '1')
  install.installed ||= sessionStorage.getItem('twa') === '1'
} catch { /* private storage may be unavailable */ }
install.installed ||= twaLaunch

const rankClock = new WeakMap<NonNullable<Run['ranking']>, number>()
function recordRank(run: Run, op: RankOp, a?: number, b?: number) {
  const trace = run.ranking
  if (!trace) return
  const size = trace.actions.length
  appendRankAction(run, op, a, b)
  if (Array.isArray(trace.gaps) && trace.gaps.length === size && trace.actions.length > size) {
    const now = performance.now()
    trace.gaps.push(Math.min(maxRankGap, Math.max(0, Math.round((now - (rankClock.get(trace) ?? now)) / 100))))
    rankClock.set(trace, now)
  }
}

let ranks: typeof import('./ui/leaderboard') | undefined
let rankParent: Screen = 'home'
function refreshRanks() {
  if (!ranks) return
  ranks.mountUpdate(document.querySelector('#update')!)
  if (screen === 'settings' && !screenEl.querySelector('.rank-delete'))
    screenEl.querySelector('.preferences')?.insertAdjacentHTML('beforeend', ranks.deleteButton())
  if (screen === 'home') {
    ranks.mountHome(screenEl)
  } else if (screen === 'end' && save.run) {
    ranks.mountResult(screenEl, save.run, reduced())
  } else if (screen === 'leaderboard') {
    const html = ranks.boardView()
    if (!html) return go(rankParent)
    const scroll = screenEl.querySelector('.rank-board')?.scrollTop ?? 0
    const focus = (document.activeElement as HTMLElement)?.dataset.act
    screenEl.innerHTML = html
    screenEl.querySelector('.rank-board')!.scrollTop = scroll
    if (focus) screenEl.querySelector<HTMLElement>('[data-act="' + focus + '"]')?.focus({ preventScroll: true })
  }
  const week = overlay.querySelector('[data-weekly-entry] .sheetbody')
  const actions = ranks.weekActions()
  week?.querySelector('.rank-week-actions')?.remove()
  if (actions) week?.insertAdjacentHTML('beforeend', '<div class="rank-week-actions">' + actions + '</div>')
}
async function loadRanks(kind?: BoardKind) {
  if (!__RANK_ENABLED__) return
  try {
    const module = await import('./ui/leaderboard')
    if (!ranks) {
      ranks = module
      ranks.watch(refreshRanks)
    }
    if (kind) void ranks.probe(kind)
    return ranks
  } catch { return }
}

let feast: Schedule | undefined
let feastTab: FestivalTab = 'overview'
const regularChapter = (id = 0) => id < 90 ? Math.floor(id / 10) : 0
let chapter = regularChapter(save.modes.trial?.id)
let trialRun: Run | null = null
const currentTrial = () => trialAt(save.modes.trial!.id)!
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
let letter: Letter | undefined
let lessonLetter = false
let duelCard: { url: string; file: File } | undefined
const opponentOf = (r: Run) => screen === 'trial' ? save.modes.trial?.opponent : r.opponent
let sharePreview = ''
let filmJob: AbortController | undefined
function stopFilm() {
  filmJob?.abort()
  filmJob = undefined
}
let lookFocus = 0, starFocus = 0, displayedSeason = 0, received = false
let wallPage = 0
let editor: typeof import('./ui/workshopEditor') | undefined
let fusionShow: typeof import('./ui/fusionShow') | undefined
let fusionHint: Screen | undefined
let workshopDraft: number[] = []
let workshopSlot = -1
let workshopFit: ResizeObserver | undefined
let postcard: File | undefined
let makingPostcard = false
let mapFocus = -1
let pendingGift = -1
let firstCut = -1
let tapPreview: { x: number; y: number; cells: number[] } | null = null
const onTray = (item: string) => item === 'turn' || item === 'pebble'
let board: import('./render/board').Board | undefined,
  selected = -1,
  aim = -1,
  shopIndex = -1,
  modal = false,
  returnFocus: HTMLElement | null = null
let anim: { end: () => void } | null = null
const getRun = () =>
  screen === 'trial'
    ? trialRun
    : screen === 'zen'
      ? save.modes.zen
      : screen === 'tutorial'
        ? training
        : save.run
function track() {
  const r = save.run
  if (!r) return
  const p = save.profile
  for (const id of r.route.gifts) seen(p, 0, id)
  for (const piece of r.deck) if (piece.enchant) seen(p, 1, enchants.indexOf(piece.enchant))
  if (r.phase === 'camp') seen(p, 1, enchants.indexOf(r.route.enchant))
  if (r.boss) seen(p, 2, bosses.indexOf(r.boss))
  seen(p, 3, alchemists.indexOf(r.hero))
  for (const it of r.relics) {
    seen(p, 0, it.id)
    if (it.id < firstSage && !p.equipped.includes(it.id)) p.equipped.push(it.id)
  }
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
  for (const id of p.sky.stamps.slice(stamps)) milestone('star', skyEvents[mutations[id]][lng])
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
let roadParent: Screen = 'home'
let settingsFromPause = false
const sheets: { html: string; focus: string | undefined }[] = []
navigation.inside = () => modal || screen !== 'home'
navigation.back = navigateBack

function backSheet() {
  if (revealingHero !== undefined) return finishHeroReveal(false)
  stopFilm()
  const parent = sheets.pop()
  if (!parent) return close()
  overlay.innerHTML = parent.html
  const buttons = [...overlay.querySelectorAll<HTMLButtonElement>('button')]
  const focus = buttons.find(b => b.dataset.act === parent.focus) ?? buttons[0]
  focus?.focus({ preventScroll: true })
}
function navigateBack() {
  if (modal) return backSheet()
  if (anim) {
    const initial = screen
    anim.end()
    // Settling the last move may already have opened a result or the next lesson.
    if (anim || screen !== initial || (screen === 'trial' && trialRun?.phase !== 'play')) return
  }
  if (modal) return
  if (screen === 'play' || screen === 'shop' || screen === 'tutorial' || screen === 'zen' ||
      (screen === 'trial' && trialRun?.phase === 'play')) return pause()
  if (screen === 'settings' || screen === 'bag') {
    const reopen = screen === 'settings' && settingsFromPause
    settingsFromPause = false
    go(previous)
    if (reopen) pause()
  } else if (screen === 'familiars') go('workshop')
  else if (screen === 'trial') action('trials',0)
  else if (screen === 'road') go(roadParent)
  else if (screen === 'leaderboard') go(rankParent)
  else if (screen === 'end') endSession()
  else go('home')
}
function close() {
  if (!modal) return
  revealingHero = undefined
  stopFilm()
  if (overlay.querySelector('.install-art')) {
    save.visits.dismissedAt = Date.now()
    persist()
  }
  if (sharePreview) URL.revokeObjectURL(sharePreview)
  sharePreview = ''
  postcard = undefined
  sheets.length = 0
  overlay.replaceChildren()
  modal = false
  screenEl.inert = false
  returnFocus?.focus({ preventScroll: true })
  showHudTips()
  returnFocus = null
  syncHistory()
}
let revealingHero: number | undefined
let openingReveal = false
let tryHeroNeedsReplace = false
function showHeroReveal() {
  const id = save.pendingHeroReveals.find(n => save.profile.heroes.includes(n))
  if (id === undefined || (screen !== 'home' && screen !== 'end') || modal || anim ||
      document.hidden || location.hash.startsWith('#c=')) return false
  if (!openingReveal) {
    openingReveal = true
    void prepareAction('new').then(() => {
      if ((screen !== 'home' && screen !== 'end') || modal || anim || document.hidden ||
          location.hash.startsWith('#c=') || !save.pendingHeroReveals.includes(id) || !save.profile.heroes.includes(id)) return
      revealingHero = id
      returnFocus = document.activeElement as HTMLElement
      modal = true
      screenEl.inert = true
      overlay.innerHTML = journey.gallery.heroReveal(id)
      overlay.querySelector<HTMLElement>('[data-act="revealLater"]')?.focus({ preventScroll: true })
      syncHistory()
    }).catch(() => notify(tr('loadFailed'))).finally(() => { openingReveal = false })
  }
  return true
}
function finishHeroReveal(tryNow: boolean) {
  const id = revealingHero
  if (id === undefined) return
  save.pendingHeroReveals = save.pendingHeroReveals.filter(n => n !== id)
  if (tryNow) save.profile.preferredHero = hero = id
  persist()
  close()
  if (tryNow) {
    daily = false
    tryHeroNeedsReplace = !!save.run && !['lost', 'won'].includes(save.run.phase)
    go('choose')
  } else if (!showHeroReveal()) maybeInstall()
}
function sheet(title: string, body: string, actions = '', key = 'flask') {
  if (!modal) returnFocus = document.activeElement as HTMLElement
  else if (overlay.querySelector('#dialogtitle')?.textContent !== title) {
    sheets.push({ html: overlay.innerHTML, focus: (document.activeElement as HTMLElement)?.dataset.act })
  }
  modal = true
  syncHistory()
  screenEl.inert = true
  overlay.innerHTML =
    '<div class="shade"><section role="dialog" aria-modal="true" aria-labelledby="dialogtitle" class="sheet"><header>' +
    (key.startsWith('relic-') ? journey.views.badge(key, 3) : '<span class="badge tint3">' + icon(key, 23) + '</span>') +
    '<h2 id="dialogtitle">' +
    title +
    '</h2>' +
    ib('close', 'x', tr('close')) +
    '</header><div class="sheetbody">' +
    body +
    '</div>' +
    (actions ? '<footer>' + actions + '</footer>' : '') +
    '</section></div>'
  overlay.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
}
function go(next: Screen) {
  close()
  if (screen === 'letter' && next !== 'letter' && location.hash.startsWith('#c=')) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
  if (next !== 'tutorial') lessonLetter = false
  selected = -1
  aim = -1
  mapFocus = -1
  if (next === 'road' && screen !== 'road') roadParent = screen === 'looks' ? 'looks' : 'home'
  if (screen === 'play' && next === 'clear') companions?.react('win')
  if (screen === 'play' && next === 'end') companions?.react(save.run?.phase === 'lost' ? 'sad' : 'win')
  screen = next
  syncHistory()
  drawUI()
}
const reduced = () => save.profile.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
function cut(scene: Scene, finish: () => void) {
  let dispose: (() => void) | undefined
  const playback = { end() {
    if (anim !== playback) return
    dispose?.()
    anim = null
    finish()
  } }
  anim = playback
  if (document.hidden) return playback.end()
  void import('./ui/cinema').then(async module => {
    const play = await module.prepare(scene, reduced(), synth)
    if (anim === playback) dispose = play(screenEl, playback.end)
  }).catch(playback.end)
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
  workshopFit?.disconnect()
  workshopFit = undefined
  stopDrag()
  tapPreview = null
  board?.destroy()
  board = undefined
  const p = save.profile,
    r = getRun()
  updateFestivals()
  if (visit(save)) persist()
  appearance()
  const onJourney =
    r && ['route', 'reward', 'camp', 'event', 'play', 'shop', 'intro', 'tutorial', 'clear'].includes(screen)
  const live = currentFestival()
  synth.scene(
    screen === 'zen' ? -2 : screen === 'trial' ? chapter : onJourney ? Math.floor(r.round / 3) : -1,
    !!r?.boss && ['intro', 'play'].includes(screen),
    live && (['festival','home'].includes(screen) || (onJourney && screen !== 'tutorial') || (screen === 'trial' && scheduleForTrial(save.modes.trial!.id))) ? programFor(live)?.music : undefined,
  )
  screenEl.className = 'view v-' + screen
  screenEl.toggleAttribute('data-sapper-armed', screen === 'play' && r?.hero === 'sapper' && r.fuse === fuseLength)
  screenEl.dataset.keeper = screen === 'play' ? r?.boss || '' : ''
  let html = ''
  const opponent = r && opponentOf(r)
  const duel = opponent ? decodeChallenge(opponent) : undefined
  if (fusionHint !== screen) fusionHint = undefined
  if (r && ['route', 'reward', 'shop'].includes(screen)) {
    const ready = recipes.some((_, i) => readyToFuse(r, i))
    const hasPair = recipes.some((_, i) => paired(r, i))
    if ((p.fusionTip === 0 && hasPair) || (p.fusionTip === 1 && ready)) {
      fusionHint = screen
      p.fusionTip = ready ? 2 : 1
      if (save.undoProfile) save.undoProfile.fusionTip = p.fusionTip
      persist()
    }
    if (!hasPair) fusionHint = undefined
  }
  const fusionGuide = fusionHint ? Math.max(0, p.workshop.familiar) : -1
  switch (screen) {
    case 'festival':
      html = festivalView.festivalPage(feast!,p,feastTab,Date.now())
      break
    case 'letter':
      html = letterView(letter!, save)
      break
    case 'opponents':
      html = historyView(save)
      break
    case 'leaderboard':
      html = ranks?.boardView() ?? ''
      break
    case 'road':
      displayedSeason = p.sky.season
      html = progression.starPath(p, starFocus, received, roadParent === 'looks' ? 'back' : 'home')
      break
    case 'looks':
      html = progression.cabinet(p, lookFocus)
      break
    case 'trials':
      html = modes.trialAtlas(chapter, save.modes) + (live ? btn('feastMap',icon('compass') + wordsFor(live).chapter[lng],'pill',live.id) : '')
      break
    case 'trial':
    case 'zen':
      html = screen === 'trial' && duel && r!.phase !== 'play' ? duelView(duel, r!, save, true) :
        modes.modeBoard(r!, screen === 'trial' ? currentTrial() : null, save)
      break
    case 'home':
      html = paintHome()
      break
    case 'workshop':
      html = editor!.editor(save, workshopDraft, workshopSlot)
      break
    case 'familiars':
      html = journeyHeader() + '<main class="workshop-familiars">' + companions!.familiarPicker(save) +
        (p.workshop.familiar >= 0 ? companions!.bondStatus(save) : '') + '</main>'
      break
    case 'departure':
      html = journey.departure()
      break
    case 'choose':
      html = journey.gallery.choose(save, hero, heat)
      break
    case 'route':
      html = journey.atlas(r!, mapFocus, routeGuide(), fusionGuide)
      break
    case 'camp':
    case 'reward':
    case 'event':
      html = journey.encounterScreen(r!, p.recipes, fusionGuide)
      break
    case 'intro':
      html = journey.gallery.intro(r!)
      break
    case 'play':
    case 'tutorial':
      html = journey.views.game(
        save,
        r!,
        screen === 'tutorial' ? lessonStep : -1,
        aim >= 0 ? tr(onTray(r!.items[aim]) ? 'tapTray' : 'tapBoard') : selected >= 0 ? tr('firstTap') : '',
        lessonLetter ? 1 : 3,
      )
      break
    case 'shop':
      html = journey.gallery.shop(r!, !!save.undo && !r!.boss && r!.items.includes('sand'), p.recipes, fusionGuide)
      break
    case 'clear':
      html = journey.gallery.clearance(r!, save)
      break
    case 'end':
      html = duel ? duelView(duel, r!, save, false) : journey.gallery.result(save, r!)
      break
    case 'settings':
      html = preferences.settings(save, !!journal.backup())
      void loadRanks('daily').then(refreshRanks)
      break
    case 'bag':
      html = journey.views.bar(tr('bag')) + '<div class="scroll">' + journey.views.pouch(r!, '', p.settings.marks, -1, p.sky.material) + '</div>'
      break
    case 'stats':
      html = preferences.stats(save)
      break
    default:
      html = collection.walls(screen, save, tab, wallPage, editor,
        screen === 'codex' && tab === 5 ? fusionShow?.recipeBook(p) : undefined)
  }
  const focusedOption = screen === 'settings' && document.activeElement?.closest<HTMLButtonElement>('button.pref')?.dataset.act
  screenEl.innerHTML = html
  if (screen === 'home') ranks?.mountHome(screenEl)
  if (__RANK_ENABLED__ && screen === 'end' && r?.ranking && !r.endless) {
    ranks?.mountResult(screenEl, r, reduced())
    void loadRanks().then(module => module?.finish(r))
  }
  const surface = ['play', 'tutorial', 'zen'].includes(screen) || (screen === 'trial' && r?.phase === 'play') ? 'board'
    : ['clear', 'end', 'trial'].includes(screen) ? 'outcome' : 'other'
  companions?.mountFamiliar(screenEl, save, surface)
  if (screen === 'home') decorateHome()
  if (screen === 'workshop') workshopFit = companions?.fitWorkshop(screenEl)
  if (focusedOption) screenEl.querySelector<HTMLButtonElement>('[data-act="' + focusedOption + '"]')?.focus({preventScroll:true})
  if (live && screen === 'play') screenEl.querySelector('.panorama')?.insertAdjacentHTML('beforeend',
    '<img class="festival-vista" alt="" src="' + asset(live,live.vista) + '">')
  if (duel && r && (screen === 'play' || (screen === 'trial' && r.phase === 'play'))) ghostHUD(screenEl, r, duel, screen === 'trial')
  if (opponent && r && (screen === 'end' || (screen === 'trial' && r.phase !== 'play'))) {
    const entry = rememberChallenge(save.challenges, opponent, false)
    if (entry.mine !== r.total) { entry.mine = r.total; entry.unread = true; persist() }
  }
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
    void import('./render/shareCard').then(m => m.shareCard(r, p.settings.marks))
      .then((file) => {
        if (shareButton.isConnected) cardFile = file
      })
      .catch(() => {})
      .finally(() => {
        shareButton.disabled = false
      })
  }
  if (screen === 'clear') journey.countRewards(screenEl, p.settings.speed)
  heatGlow(screen === 'play' || screen === 'tutorial' ? r!.combo : 0)
  const el = document.querySelector<HTMLCanvasElement>('#board')
  if (el && r) {
    const hint = screen === 'trial' ? save.modes.trial?.hint : undefined
    const hintCells = hint !== undefined && r.tray[0] ? evaluate(r, r.tray[0], hint % boardWidth(r), Math.floor(hint / boardWidth(r))).drop : []
    board = new journey.Board(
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
  ranks?.mountUpdate(document.querySelector('#update')!)
  if (screen === 'settings') screenEl.querySelector('.preferences')?.insertAdjacentHTML('beforeend', ranks?.deleteButton() ?? '')
  contextTip()
  showHudTips()
  if (screen === 'home' && welcome) { welcome = false; showWelcome() }
  if (!showHeroReveal()) maybeInstall()
}
const journeyHeader = () => '<header class="workshop-toolbar">' + ib('back', 'back', tr('back')) + '</header>'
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
  app.dataset.comboTier = String(comboTier(combo))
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
      labelled(journey.stall(), tr('hintShop'), 'detail-art') + '<p>' + tr('hintShopBody') + '</p>',
      btn('close', tr('gotIt'), 'primary'),
      'shop',
    )
  }
}
function maybeInstall() {
  if (
    !['home', 'clear', 'route'].includes(screen) ||
    modal ||
    openingReveal ||
    install.installed ||
    document.hidden ||
    screenEl.querySelector('.welcome-back') ||
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    !installDue(save, Date.now())
  )
    return
  const ios = iosSafari()
  if (!ios && (!install.event || !/Android/i.test(navigator.userAgent))) return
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
install.changed = () => {
  if (install.installed && overlay.querySelector('.install-art')) close()
  else maybeInstall()
}
function startTraining(step = 0) {
  lessonStep = step
  training = lesson(step, step ? training : null)
  go('tutorial')
}
function nextLesson() {
  if (!lessonLetter && lessonStep < 2) startTraining(lessonStep + 1)
  else afterLesson()
}
function afterLesson() {
  close()
  save.profile.tutorial = true
  persist()
  training = null
  if (lessonLetter) {
    lessonLetter = false
    startDuel()
  } else if (lessonBack) {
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
  tryHeroNeedsReplace = false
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
  const now = Date.now()
  const recipe = daily && save.run?.daily === dailyDate ? save.run.festival : ruleFor(daily && dailyDate !== dayKey(now)
    ? activeAt(schedules,Date.parse(dailyDate + 'T00:00:00+08:00')) : currentFestival(now))
  resetRun(newRun(seed, alchemists[hero], heat, daily ? dailyDate : '', poolFor(p), p.stats.runs === 0, weekly(daily ? dailyDate : dayKey()), recipe))
  if (opening === 'departure') save.visits.awaitingFirstMap = true
  if (__RANK_ENABLED__ && daily) save.run!.ranking = { board: 'daily', key: dailyDate, actions: [], version: RANK_VERSION, gaps: [] }
  if (opening !== 'map') {
    const col = save.run!.route.rows[0].indexOf('small')
    if (chooseNode(save.run!, col)) recordRank(save.run!, RankOp.Node, col)
  }
  track()
  if (opening === 'departure') {
    synth.play('win')
    go('departure')
    setTimeout(() => { if (screen === 'departure') phase() }, 1500)
  } else phase()
}
function beginRankWeek(retryKey?: string) {
  const run = ranks?.startWeek(retryKey)
  if (!run) return
  daily = false
  resetRun(run)
  track()
  phase()
}
function resetRun(r: Run) {
  archiveReplay()
  save.recordAtStart = save.profile.stats.best
  save.run = r
  save.undo = null
  save.undoProfile = null
  save.prior = null
  save.awarded = false
  save.sandEarned = 0
  save.unlocks = []
}
function startDuel() {
  if (!letter || !('data' in letter)) return
  const { data: c, token } = letter
  if (c.trial !== undefined) {
    const attempt = save.modes.trial
    const t = trialAt(c.trial)!
    if (attempt?.opponent !== token || replayTrial(t, attempt.moves).phase !== 'play')
      save.modes.trial = { id: c.trial, moves: [], opponent: token }
    action('openTrial', c.trial)
  } else {
    if (save.run?.opponent !== token || ['lost', 'won'].includes(save.run.phase)) {
      resetRun(acceptRun(c))
      save.run!.opponent = token
      track()
    }
    phase()
  }
}
async function readLetter(token: string, current: () => boolean = () => true, received = true) {
  let next: Letter
  try {
    const data = decodeChallenge(token)
    if (data.hero >= dailyHeroes.length) await loadNewAlchemists()
    if (data.trial !== undefined) {
      await loadTrials(data.trial)
      const e = scheduleForTrial(data.trial)
      if (e) await Promise.all([loadProgram(e),loadFestivalView()])
      if (!trialAt(data.trial) || !verifyTrial(data, trialAt(data.trial)!)) throw Error('replay')
    }
    next = { token, data }
  } catch (e) {
    next = { error: e instanceof LinkError ? e.reason : 'invalidReplay' }
  }
  if (!current()) return
  if (received && 'data' in next) { rememberChallenge(save.challenges, token, false); persist() }
  const fragment = location.hash
  // Keep the workshop history entry clean. Only the open letter carries the reloadable URL.
  if (fragment.startsWith('#c=')) history.replaceState(history.state, '', location.pathname + location.search)
  anim?.end()
  letter = next
  go('letter')
  if (fragment.startsWith('#c=')) queueMicrotask(() => {
    if (screen === 'letter' && letter === next) history.replaceState(history.state, '', fragment)
  })
}
function openFragment() {
  const fragment = location.hash
  if (fragment.startsWith('#c=')) void readLetter(fragment.slice(3), () => location.hash === fragment)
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
  journey.pulsePotion(screenEl, r.items.indexOf('sand'), save.profile.settings.speed)
  const current = save.profile
  const prefs = current.settings
  save.profile = save.undoProfile
  save.profile.settings = prefs
  save.profile.tips = current.tips
  save.profile.equipped = current.equipped
  save.profile.fusionTip = current.fusionTip
  save.profile.seals = current.seals
  save.profile.workshop.owned = current.workshop.owned
  if (r.endless) save.sandEarned -= Math.max(0, (r.paidStageDust ?? 0) - (old.paidStageDust ?? 0))
  save.run = old
  if (r.ranking) {
    old.ranking = r.ranking
    recordRank(old, RankOp.Undo)
  }
  save.prior = metrics(old)
  save.awarded = old.endless
  if (!save.awarded) save.sandEarned = 0
  save.unlocks = save.unlocks.filter((k) =>
    k[0] === 'a'
      ? save.profile.achievements.includes(+k.slice(1))
      : save.profile.heroes.includes(+k.slice(1)),
  )
  save.pendingHeroReveals = save.pendingHeroReveals.filter(id => save.profile.heroes.includes(id))
  invalidateUndo()
  track()
  phase()
}
function pause() {
  stopDrag()
  const tutorial = screen === 'tutorial'
  const destination = screen === 'trial' ? 'trials' : tutorial && lessonBack ? 'settings' : 'home'
  const r = getRun()
  const store = tr(saveError ? (journal.issue ?? 'saveFail') : 'saved')
  let recap = ''
  if (r) {
    const score = tr('score') + ' ' + fmt(r.score) + ' / ' + fmt(r.target)
    const pct = Math.min(100, Math.round(r.score * 100 / Math.max(1, r.target)))
    const nodes = r.route.rows.flatMap((row, depth) => row.map((kind, col) => {
      const x = nodeX(depth, col), y = nodeY(depth)
      const parents = depth ? r.route.rows[depth - 1].map((_, i) => i).filter(i => depth === 2 || Math.abs(i - col) <= 1) : [-1]
      const visited = r.route.path[depth] === col
      const roads = parents.map(i => trail(depth ? nodeX(depth - 1, i) : 50, depth ? nodeY(depth - 1) : 93,
        x, y, visited && (depth === 0 || r.route.path[depth - 1] === i) ? 'visited' : '')).join('')
      return roads + `<circle cx="${x}" cy="${y}" r="5" fill="${visited ? siteColor[kind] : '#53606a'}"/>`
    })).join('')
    recap = '<div class="pause-recap">' +
      (screen === 'play' && !r.endless ? labelled('<svg viewBox="0 0 100 100" aria-hidden="true">' + nodes + '</svg>',
        journey.views.floor(r) + ' / ' + r.route.path.map((col, depth) => txt(journey.nodeText[r.route.rows[depth][col]])).join(' · ')) : '') +
      labelled(`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" class="pause-ring-track"/><circle cx="50" cy="50" r="41" pathLength="100" stroke-dasharray="${pct} 100" class="pause-ring-fill"/><text x="50" y="55" text-anchor="middle">${pct}%</text></svg>`, score) +
      (tutorial ? '' : iconControl('pauseSave', saveError ? 'info' : 'check', store)) + '</div>' +
      (r.relics.length ? '<div class="pause-relics" role="group" aria-label="' + tr('relic') + '">' +
        r.relics.map(it => labelled(journey.views.badge(journey.relicIcon(it.id)), txt(journey.relicText[it.id]))).join('') + '</div>' : '')
  }
  sheet(tr('paused'), recap,
    iconControl('close', 'play', tr('continue'), 'primary pause-key', undefined, 34) +
      (tutorial ? iconControl('skip', 'next', tr('skip'), 'btn pause-key', undefined, 34)
        : iconControl('settings', 'gear', tr('settings'), 'btn pause-key', undefined, 34)) +
      iconControl(destination === 'settings' ? 'exitLesson' : destination,
        destination === 'trials' ? 'compass' : destination === 'settings' ? 'back' : 'home',
        tr(destination === 'trials' ? 'trialMap' : destination), 'btn pause-key', undefined, 34),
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
  const entry = journey.potionText[potions.indexOf(item)]
  sheet(
    first ? tr('hintPotion') + ' · ' + txt(entry) : txt(entry),
    labelled(journey.specimen('potion', potions.indexOf(item), 90), txt(entry), 'detail-art') +
      '<p>' +
      txt(entry, true) +
      '</p>',
    item === 'phoenix'
      ? journey.views.tag('leaf', tr('auto'))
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
    txt(journey.relicText[it.id]),
    journey.vista(journey.relicArt(it.id, 106), '#d5bb8c') +
      labelled(journey.relicRecipe(it.id), txt(journey.relicText[it.id], true)) +
      journey.views.tag('gem', it.id >= firstSage ? fusionWord('sage') : set('rarity', relics[it.id].rarity)) +
      fusionOrigin(it.id) +
      (journey.relicTheme(it.id) ? journey.views.tag('star', journey.relicTheme(it.id)) : '') +
      '<p>' +
      txt(journey.relicText[it.id], true) +
      '</p>' +
      (journey.relicTheme(it.id) ? '<p>' + tr('setInfo') + '</p>' : '') +
      (it.temporary ? journey.views.tag('clock', tr('temp')) : ''),
    r.phase === 'shop' && !it.temporary
      ? btn('sell', tr('sell') + ' · ' + Math.floor(it.paid / 2) + ' ' + tr('gold'), 'btn', i)
      : '',
    journey.relicIcon(it.id),
  )
}
function targeted(i: number) {
  const r = getRun()!
  if (useItem(r, aim, i, Date.now())) {
    recordRank(r, RankOp.Potion, aim, i)
    journey.pulsePotion(screenEl, aim, save.profile.settings.speed)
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
  recordRank(r, RankOp.Buy, shopIndex, target)
  invalidateUndo()
  synth.play('coin')
  track()
  close()
  drawUI()
  if (source) journey.animatePurchase(screenEl, source, o, r.relics.findIndex(it => it.id === o.id))
}
function offer(i: number) {
  shopIndex = i
  const r = save.run!,
    o = r.shop[i]
  const full =
    (o.kind === 'potion' && r.items.length >= potionSlots(r)) || (o.kind === 'relic' && r.relics.length >= slots(r))
  const label = full
    ? tr('full')
    : r.gold < o.cost
      ? tr('noGold')
      : tr('buy') + ' · ' + o.cost + ' ' + tr('gold')
  sheet(
    journey.views.offerName(o),
    journey.gallery.offerBack(o),
    btn('buy', label, 'primary', i, full || r.gold < o.cost || (o.kind === 'remove' && r.deck.length <= 1)),
    'shop',
  )
}
function archiveReplay() {
  const r = save.run
  if (r?.phase === 'won' || r?.phase === 'lost' || r?.endless) save.lastReplay = r.replay?.best
}
function endSession() {
  archiveReplay()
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
      journey.tileSvg(t, r.boss === 'mirror', save.profile.settings.marks, save.profile.sky.material, markerFor(r.festival?.id)) +
      '</div><p>' +
      journey.views.tileDescription(t) +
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
    journey.views.floor(r) +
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
async function share(sendCard = false) {
  const file = cardFile
  const log = save.run?.replay
  if (file && (sendCard || !(log?.best || log?.legend))) {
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
    (log?.best || log?.legend ? btn('film', tr('film'), 'primary') : '') +
      (file && navigator.canShare?.({ files: [file] }) ? btn('printCard', tr('printCard')) : '') +
      btn('copyScore', tr('copyResult'), 'btn'),
    'share',
  )
}
async function makePostcard() {
  if (makingPostcard || !companions) return
  const module = companions, draft = [...workshopDraft], profile = save.profile
  const button = screenEl.querySelector<HTMLButtonElement>('[data-act="workshopPhoto"]')!
  makingPostcard = button.disabled = true
  button.setAttribute('aria-busy', 'true')
  try {
    const live = currentFestival()
    let art: string | undefined
    if (live) {
      const response = await fetch(asset(live, live.workshop))
      if (response.ok) art = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await response.text())
    }
    const { workshopPostcard } = await import('./render/shareCard')
    const file = await workshopPostcard(module.sceneArt(save, draft, art, true), module.ww('photo'),
      profile.workshop.familiar < 0 ? tr('title') : module.companionName(profile.workshop.familiar))
    if (!button.isConnected || modal) return
    sharePreview = URL.createObjectURL(file)
    postcard = file
    sheet(module.ww('photo'), `<img class="workshop-card-preview" src="${sharePreview}" alt="${module.ww('photo')}">`,
      ib('savePostcard', 'download', module.ww('download')) +
        (navigator.canShare?.({ files: [file] }) ? ib('sendPostcard', 'share', tr('share')) : ''), 'camera')
  } catch {
    if (button.isConnected) notify(tr('loadFailed'))
  } finally {
    makingPostcard = button.disabled = false
    button.removeAttribute('aria-busy')
  }
}
function draftLetter(r: Run) {
  const book = save.challenges
  if (!book.name) {
    const chars = tr('nameChars'), dice = crypto.getRandomValues(new Uint32Array(2))
    book.name = tr('defaultDuelName') + chars[dice[0] % chars.length] + chars[dice[1] % chars.length]
    persist()
  }
  sheet(tr(opponentOf(r) ? 'rematch' : 'challenge'),
    '<label class="duel-field">' + tr('nickname') + '<input id="duel-name" maxlength="32" value="' +
    esc(book.name) + '" autocomplete="nickname"></label>', btn('createDuel', tr('createLink'), 'primary'), 'duel')
}
async function publishLetter(r: Run) {
  const book = save.challenges
  const name = cleanName(overlay.querySelector<HTMLInputElement>('#duel-name')!.value) || book.name!
  const attempt = screen === 'trial' ? save.modes.trial! : undefined
  const trial = attempt ? currentTrial() : undefined
  const invitation = fromResult(r, name, save.profile.sky.frame, attempt)
  const opponent = opponentOf(r)
  const token = encodeChallenge(invitation), url = challengeUrl(token)
  rememberChallenge(book, token, true, opponent)
  book.name = name
  persist()
  duelCard = undefined
  sheet(tr('duelLetter'), '<div class="duel-print"></div><input class="duel-link" readonly aria-label="' +
    tr('sendLink') + '" value="' + url + '">', (typeof navigator.share === 'function' ? btn('sendDuel', icon('share') + tr('sendLink'), 'primary') : '') +
    btn('copyDuel', icon('chain') + tr('copyLink')) + (highlights(r).length ? btn('film', tr('film')) : ''), 'duel')
  const holder = overlay.querySelector<HTMLElement>('.duel-print')!
  try {
    const { shareCard } = await import('./render/shareCard')
    const file = await shareCard(r, save.profile.settings.marks, url, trial)
    if (!holder.isConnected) return
    duelCard = { url, file }
    if (sharePreview) URL.revokeObjectURL(sharePreview)
    sharePreview = URL.createObjectURL(file)
    holder.innerHTML = '<img class="share-print" src="' + sharePreview + '" alt="' + tr('duelLetter') + '">' +
      (navigator.canShare?.({ files: [file] }) ? btn('sendDuelCard', tr('printCard')) : '')
  } catch { if (holder.isConnected) notify(tr('loadFailed')) }
}
async function sendLetter(a: string) {
  const input = overlay.querySelector<HTMLInputElement>('.duel-link')
  if (!input) return
  try {
    if (a === 'sendDuelCard' && duelCard?.url === input.value)
      await navigator.share({ title: tr('duelLetter'), text: input.value, files: [duelCard.file] })
    else if (a === 'sendDuel' && navigator.share) await navigator.share({ title: tr('duelLetter'), url: input.value })
    else { await navigator.clipboard.writeText(input.value); notify(tr('copied')) }
  } catch (e) { if ((e as Error).name !== 'AbortError') { input.focus(); input.select() } }
}
async function makeFilm(clip: Highlight, index: number, link = gameUrl) {
  if (link !== gameUrl && !verifyHighlight(decodeChallenge(link.split('#c=')[1]), clip)) {
    notify(tr('invalidReplay'))
    return
  }
  stopFilm()
  const job = new AbortController()
  filmJob = job
  sheet(tr('renderFilm'), '<div class="film-work" role="status"><progress max="100" value="0"></progress><b>0%</b></div>', '', 'share')
  const work = overlay.querySelector<HTMLElement>('.film-work')!
  work.dataset.filmLink = link
  const meter = work.querySelector('progress')!, label = work.querySelector('b')!
  const retry = () => btn(index < 0 ? 'lastFilm' : 'recordFilm', tr('renderFilm'), 'btn', index)
  try {
    if ((clip.hero ?? 0) >= dailyHeroes.length) await loadNewAlchemists()
    const media = await import('./render/replayFilm')
    job.signal.throwIfAborted()
    if (!media.supported()) { work.textContent = tr('filmUnsupported'); return }
    const file = await media.record(clip, synth, n => {
      if (n !== meter.value) { meter.value = n; label.textContent = n + '%' }
    }, job.signal, link)
    job.signal.throwIfAborted()
    const url = URL.createObjectURL(file)
    job.signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true })
    const native = !!navigator.canShare?.({ files: [file] }) && !!navigator.share
    work.innerHTML = '<video class="film-print" controls playsinline></video>' +
      '<div class="film-actions">' + (native ? '<button class="primary send-film">' + tr('sendFilm') + '</button>' : '') +
      '<a class="btn download-film">' + tr('saveFilm') + '</a></div>'
    work.querySelector('video')!.src = url
    const download = work.querySelector<HTMLAnchorElement>('a')!
    download.href = url; download.download = file.name
    work.querySelector('button')?.addEventListener('click', () => {
      void navigator.share({ files: [file], title: tr('title'), ...(link !== gameUrl ? { text: link } : {}) }).catch(err => {
        if (err.name !== 'AbortError') download.focus()
      })
    })
  } catch {
    if (work.isConnected) work.innerHTML = '<p>' + tr('filmFailed') + '</p>' + retry()
  }
}
let loading: number | undefined
export async function dispatch(a: string, n: number, earlyIntent?: number) {
  if (loading !== undefined && currentIntent(loading)) return
  const intent = earlyIntent ?? beginIntent()
  loading = intent
  try {
    await prepareAction(a)
    if (a === 'decorateWorkshop' || (a === 'tab' && n === 4))
      editor ??= await import('./ui/workshopEditor')
    if (a === 'fuse' || (a === 'tab' && n === 5)) fusionShow ??= await import('./ui/fusionShow')
    if (a === 'decorateWorkshop' || a === 'pickFamiliar' || a === 'petFamiliar' ||
      save.profile.workshop.familiar >= 0 && ['resume', 'new', 'daily', 'learn', 'zen', 'openTrial', 'acceptDuel'].includes(a))
      await loadCompanions().catch(() => {})
    if (['resume','new','daily','learn','zen','openTrial','acceptDuel','looks'].includes(a)) await loadWornPrograms()
    if (a === 'festival' || a === 'feastMap') {
      const e = published().find(event => event.id === n) ?? published()[0]
      if (e) await Promise.all([loadProgram(e),loadFestivalView()])
    }
    if (a === 'openTrial' || a === 'trialReset') await loadTrials(a === 'openTrial' ? n : save.modes.trial?.id)
    if (currentIntent(intent)) action(a, n)
  } catch (error) {
    notify(tr('loadFailed'))
    console.error(error)
  } finally {
    if (loading === intent) loading = undefined
    finishIntent(intent)
  }
}
function action(a: string, n: number) {
  const r = getRun(),
    p = save.profile
  switch (a) {
    case 'decorateWorkshop':
      if (screen !== 'home' || modal || !companions) break
      workshopDraft = [...p.workshop.worn]
      workshopSlot = -1
      go('workshop')
      break
    case 'workshopSlot':
      workshopSlot = n === workshopSlot ? -1 : n
      drawUI()
      screenEl.querySelector<HTMLButtonElement>(`[data-act="workshopSlot"][data-n="${n}"]`)?.focus({ preventScroll: true })
      break
    case 'furnishing':
      if (n >= 0 && !p.workshop.owned.includes(n)) {
        sheet(editor!.furnishingName(n), '<p>' + esc(editor!.furnishingHelp(n)) + '</p>', '', 'hammer')
      } else {
        workshopDraft[workshopSlot] = n
        drawUI()
        screenEl.querySelector<HTMLButtonElement>(`[data-act="furnishing"][data-n="${n}"]`)?.focus({ preventScroll: true })
      }
      break
    case 'confirmWorkshop':
      workshopDraft.forEach((id, i) => equipFurnishing(p.workshop, i, id))
      if (save.undoProfile) {
        save.undoProfile.workshop.owned = [...p.workshop.owned]
        save.undoProfile.workshop.worn = [...p.workshop.worn]
      }
      persist()
      go('home')
      break
    case 'familiarPicker':
      go('familiars')
      break
    case 'pickFamiliar':
      companions?.previewFamiliar(screenEl, save, n)
      break
    case 'confirmFamiliar':
      if (screen !== 'familiars' && (screen !== 'home' || p.workshop.familiar >= 0)) break
      p.workshop.familiar = n
      if (save.undoProfile) save.undoProfile.workshop.familiar = n
      persist()
      go(screen === 'familiars' ? 'workshop' : 'home')
      break
    case 'petFamiliar':
      companions?.pet()
      break
    case 'workshopInfo':
      sheet(editor!.furnishingName(n), '<p>' + esc(editor!.furnishingHelp(n)) + '</p>', '', 'hammer')
      break
    case 'workshopPhoto':
      void makePostcard()
      break
    case 'sendPostcard':
      if (postcard) void navigator.share?.({ files: [postcard], title: companions!.ww('photo') }).catch(() => {})
      break
    case 'savePostcard':
      if (postcard && sharePreview) {
        const link = document.createElement('a')
        link.href = sharePreview
        link.download = postcard.name
        link.click()
      }
      break
    case 'festival':
    case 'feastMap': {
      const e = published().find(event => event.id === n) ?? published()[0]
      if (e) { feast = e; feastTab = a === 'feastMap' ? 'map' : screen === 'looks' ? 'shop' : 'overview'; go('festival') }
      break
    }
    case 'feast-overview': case 'feast-shop': case 'feast-map':
      feastTab = a.slice(6) as FestivalTab
      drawUI()
      break
    case 'feastRule':
      if (feast) sheet(wordsFor(feast).name[lng], '<p>' + wordsFor(feast).rule[lng] + '</p><p>' + fw('rate').replace('{n}',String(feast.perDust)) + '</p>')
      break
    case 'feastDaily': case 'feastMilestone': {
      const detail = feast && festivalView.taskDetail(feast,p,a === 'feastDaily',n,Date.now())
      if (detail) sheet(detail.title,detail.body)
      break
    }
    case 'feastPrize': {
      const item = feast && programFor(feast).shop.find(it => it.id === n)
      if (!feast || !item) break
      if (p.festivals[feast.id]?.owned.includes(n)) {
        wearPrize(p,feast,item)
        if (save.undoProfile && !wearPrize(save.undoProfile,feast,item)) invalidateUndo()
      } else if (redeem(p,feast,item,Date.now())) {
        invalidateUndo()
        synth.play('coin')
      }
      persist()
      drawUI()
      break
    }
    case 'opponents':
      for (const entry of save.challenges.entries) entry.unread = false
      persist()
      go('opponents')
      break
    case 'historyLetter': {
      const entry = save.challenges.entries[n]
      if (entry) void readLetter(entry.sent && entry.rival ? entry.rival : entry.token, () => screen === 'opponents', !entry.sent)
      break
    }
    case 'acceptDuel':
      if (letter && 'data' in letter) {
        if (!p.tutorial) { lessonBack = false; lessonLetter = true; startTraining() }
        else startDuel()
      }
      break
    case 'challenge':
      if (r && (r.phase === 'lost' || r.phase === 'won')) draftLetter(r)
      break
    case 'createDuel':
      if (r) void publishLetter(r).catch(() => notify(tr('loadFailed')))
      break
    case 'sendDuel':
    case 'sendDuelCard':
    case 'copyDuel':
      void sendLetter(a)
      break
    case 'road':
      starFocus = nextTier(p)
      received = false
      go('road')
      break
    case 'weekly':
    case 'runWeek':
    case 'stamp': {
      const m = a === 'stamp' ? mutations[n] : a === 'runWeek' ? r?.mutation : weekly()
      if (m) sheet(skyEvents[m][lng], progression.eventDetail(p, m), '', 'star')
      if (__RANK_ENABLED__ && a === 'weekly') {
        overlay.querySelector('.sheet')?.setAttribute('data-weekly-entry', '')
        refreshRanks()
        void loadRanks('weekly').then(refreshRanks)
      }
      break
    }
    case 'rankDaily':
    case 'rankWeekly':
      if (ranks?.open(a === 'rankDaily' ? 'daily' : 'weekly', screen === 'end' ? r ?? undefined : undefined)) {
        rankParent = screen
        go('leaderboard')
      }
      break
    case 'rankWeekPlay':
      if (!ranks?.weekActions()) break
      if (save.run) sheet(tr('newRun'), '<p>' + tr('discard') + '</p>',
        btn('rankWeekConfirm', tr('confirm'), 'primary') + btn('close', tr('cancel'), 'textbtn'))
      else beginRankWeek()
      break
    case 'rankWeekConfirm':
      beginRankWeek()
      break
    case 'rankShuffle':
      ranks?.shuffle(rankParent === 'end' ? save.run ?? undefined : undefined)
      break
    case 'rankDelete': {
      const dialog = ranks?.deleteDialog()
      if (dialog) sheet(dialog.title, dialog.body, dialog.action, 'lock')
      break
    }
    case 'rankDeleteConfirm':
      close()
      void ranks?.erase(save.run ?? undefined, save.undo ?? undefined).then(message => { persist(); if (message) notify(message) })
      break
    case 'rankMe': {
      const row = screenEl.querySelector<HTMLElement>('.rank-own')
      row?.scrollIntoView({ block: 'center', behavior: reduced() ? 'instant' : 'smooth' })
      row?.focus({ preventScroll: true })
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
      lookFocus = starts[n] + (equipped(p)[n] < 100 ? equipped(p)[n] : 0)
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
        const d = collection.wallDetail('awards', save, 0, via.value)
        sheet(d.title, d.art + '<p>' + d.body + '</p>', '', 'award')
      } else if (equipLook(p, n)) {
        if (save.undoProfile && !equipLook(save.undoProfile, n)) invalidateUndo()
        persist()
        drawUI()
      }
      break
    }
    case 'titles':
      sheet(word('title'), progression.titleShelf(p), '', 'award')
      break
    case 'wearTitle':
      if (p.sky.titles.includes(n)) {
        p.sky.title = n
        if (save.undoProfile?.sky.titles.includes(n)) save.undoProfile.sky.title = n
        persist()
      }
      close()
      drawUI()
      break
    case 'trials': {
      const e = screen === 'trial' && scheduleForTrial(save.modes.trial!.id)
      if (e && phaseAt(e,Date.now()) !== 'before') { feast = e; feastTab = 'map'; go('festival') }
      else go('trials')
      break
    }
    case 'chapterNext':
    case 'chapterPrev':
      chapter = (chapter + (a === 'chapterNext' ? 1 : chapters.length - 1)) % chapters.length
      drawUI()
      break
    case 'openTrial':
    case 'trialReset': {
      const id = a === 'trialReset' ? save.modes.trial!.id : n
      const t = trialAt(id)
      if (!t || !canStartTrial(id, save.modes.trial)) { drawUI(); return }
      if (a === 'trialReset') save.modes.trial = { ...save.modes.trial!, moves: [] }
      else if (save.modes.trial?.id !== id) save.modes.trial = { id, moves: [] }
      if (a === 'trialReset') delete save.modes.trial!.hint
      chapter = regularChapter(id)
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
          ? modes.trialRules(currentTrial()) + '<p>' + tr('hintHelp') + '</p>'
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
        journey.views.row(tr('peakCombo'), fmt(r!.maxCombo)) + journey.views.row(tr('lineTotal'), fmt(r!.lines)),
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
      replaceSave(restored)
      hero = save.profile.preferredHero ?? 0
      chapter = regularChapter(save.modes.trial?.id)
      trialRun = null
      previous = 'home'
      go('home')
      notify(tr('restored'))
      break
    }
    case 'close':
      backSheet()
      break
    case 'revealLater':
    case 'revealTry':
      finishHeroReveal(a === 'revealTry')
      break
    case 'new':
      launch(false)
      break
    case 'daily': {
      if (__RANK_ENABLED__) {
        void loadRanks('daily')
        const actions = ranks?.dailyActions()
        if (screen === 'home' && actions) {
          sheet(tr('daily'), '', actions, 'calendar')
          break
        }
      }
      launch(true)
      break
    }
    case 'rankDailyPlay':
      close()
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
      navigateBack()
      break
    case 'looks':
      lookFocus = p.sky.material < 100 ? p.sky.material : 0
      go('looks')
      break
    case 'tasks':
    case 'codex':
    case 'awards':
    case 'stats':
      wallPage = 0
      go(a)
      break
    case 'exitLesson':
      training = null
      lessonBack = false
      go('settings')
      break
    case 'settings':
      settingsFromPause = modal && overlay.querySelector('#dialogtitle')?.textContent === tr('paused')
      previous = screen
      go('settings')
      break
    case 'learn':
      lessonBack = true
      startTraining()
      break
    case 'about':
      sheet(tr('about'), preferences.about(), '', 'info')
      break
    case 'aboutDetail': {
      const key = preferences.aboutDetails[n]
      if (key) sheet(tr('details'), '<p>' + tr(key) + '</p>', '', 'info')
      break
    }
    case 'statInfo': {
      const entry = preferences.statEntries(save)[n]
      if (entry) sheet(entry.label, '<p>' + fmt(entry.value) + '</p>', '', 'stats')
      break
    }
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
      if (!p.settings.reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        screenEl.querySelector('.hero-card-figure .figure')?.animate(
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
        const ending = r.ending
        delete r.ending
        persist()
        if (r.phase === 'won') cut({ kind: 'ending', r, first: ending === 'first' }, phase)
        else phase()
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
          txt(journey.bossText[3]),
          journey.vista(journey.keeperArt(3, 120), '#d6a294') +
            journey.views.tag(['fire', 'drop', 'leaf', 'metal'][r!.picky], set('elements', r!.picky)) +
            '<p>' +
            txt(journey.bossText[3], true) +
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
      sheet(tr('mastery'), journey.views.masteryCard(save, hero, true), '', 'award')
      break
    case 'stockBag':
      sheet(
        tr('bag'),
        r!.items
          .map((item) =>
            labelled(journey.specimen('potion', potions.indexOf(item), 40), txt(journey.potionText[potions.indexOf(item)])),
          )
          .join('') + journey.views.pouch(r!, '', p.settings.marks, -1, p.sky.material),
      )
      break
    case 'resultInfo':
      sheet(
        tr('record'),
        journey.views.tag('compass', journey.views.floor(r!) + ' · ' + journey.stageName(r!)) +
          (r!.phase === 'lost'
            ? journey.views.tag('pot', tr(r!.endReason === 'full' ? 'defeatFull' : 'defeatSteps'))
            : '') +
          journey.views.row(tr('total'), fmt(r!.total)) +
          journey.views.row(tr('sand'), '+' + fmt(save.sandEarned)) +
          (r!.daily ? journey.views.row(tr('dailyBest'), fmt(p.daily.best)) : '') +
          (r!.endless
            ? journey.views.row(
                tr('endDepth'),
                fmt(endlessFloor(r!)) + ' · ' + tr('oldRecord') + ' ' + fmt(r!.previousEndless.floor),
              ) +
              journey.views.row(
                tr('endPoints'),
                fmt(endlessScore(r!)) + ' · ' + tr('oldRecord') + ' ' + fmt(r!.previousEndless.score),
              )
            : '') +
          journey.views.masteryCard(save, alchemists.indexOf(r!.hero)) +
          (save.unlocks.length
            ? '<h3>' +
              tr('newUnlock') +
              '</h3>' +
              save.unlocks
                .map((k) =>
                  journey.views.tag(
                    k[0] === 'a' ? 'award' : 'flask',
                    k[0] === 'a' ? set('achievement', +k.slice(1)) : txt(journey.heroText[+k.slice(1)]),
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
    case 'recipeInfo':
      if (screen === 'codex' && tab === 5 && p.recipes.includes(n)) {
        const detail = fusionShow!.recipeDetail(firstSage + n)
        sheet(detail.title, detail.body, '', 'pot')
      }
      break
    case 'codexPrize':
      if (tab < 4) sheet(tr('progressInfo'), '<p>' + collection.prizeText(save, tab) + '</p>', '', 'award')
      break
    case 'codexInfo':
    case 'awardInfo':
    case 'missionInfo': {
      const d = collection.wallDetail(screen, save, tab, n)
      sheet(
        d.title,
        labelled(d.art, d.title, 'detail-art ' + (d.known ? '' : 'silhouette')) + '<p>' + d.body + '</p>',
        d.actions,
      )
      break
    }
    case 'inspectGift':
      sheet(
        txt(journey.relicText[n]),
        journey.vista(journey.relicArt(n, 108), '#dec188') +
          journey.views.tag('gem', set('rarity', relics[n].rarity)) +
          (journey.relicTheme(n) ? journey.views.tag('star', journey.relicTheme(n)) : '') +
          '<p>' +
          txt(journey.relicText[n], true) +
          '</p>',
        btn('gift', tr('enlist'), 'primary', n),
        journey.relicIcon(n),
      )
      break
    case 'inspectDeal': {
      const index = r!.route.event,
        e = journey.encounters[index]
      sheet(
        e[lng],
        journey.vista(journey.eventArt(index, 110), '#c8a6d9') + '<p>' + e[lng + 2] + '</p><p>' + e[lng + 4] + '</p>',
        btn('bargain', tr('offerDeal'), 'primary', 0, journey.events[index].available?.(r!) === false),
        'omen',
      )
      break
    }
    case 'mapLegend': {
      const kind = r!.route.rows[Math.floor(n / 3)][n % 3]
      if (kind === 'boss') action('forecast', bosses.indexOf(r!.order[Math.floor(r!.round / 3) % 8]))
      else
        sheet(
          txt(journey.nodeText[kind]),
          journey.vista(journey.landmarkArt(kind, 110), '#9dc9b6') + '<p>' + txt(journey.nodeText[kind], true) + '</p>',
        )
      break
    }
    case 'forecast':
      sheet(txt(journey.bossText[n]), journey.vista(journey.keeperArt(n, 126), '#d6a294') + '<p>' + txt(journey.bossText[n], true) + '</p>')
      break
    case 'stopInfo': {
      const k = r!.route.rows[r!.route.path.length][n]
      sheet(txt(journey.nodeText[k]), journey.vista(journey.landmarkArt(k, 110), '#9dc9b6') + '<p>' + txt(journey.nodeText[k], true) + '</p>')
      break
    }
    case 'heroInfo':
      sheet(
        txt(journey.heroText[n]),
        journey.vista(
          p.heroes.includes(n) ? journey.heroArt(n, 120) : '<span class="silhouette">' + journey.heroArt(n, 120) + '</span>',
          '#b3cfb2',
        ) +
          '<p>' +
          txt(journey.heroText[n], true) +
          '</p><p>' +
          tr('masterInfo') +
          '</p>' +
          (!p.heroes.includes(n) ? journey.views.tag('lock', set('unlock', n)) : ''),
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
                journey.views.tag(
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
                      journey.relicArt(id, 28) +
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
        recordRank(r, RankOp.Node, n)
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
            .map((it, i) => btn('swapGift', journey.views.badge(journey.relicIcon(it.id)) + txt(journey.relicText[it.id]), 'entry', i))
            .join(''),
        )
      } else if (collect(r, n)) {
        recordRank(r, RankOp.Gift, n + 1)
        synth.play('coin')
        track()
        phase()
      }
      break
    case 'swapGift':
      if (r && collect(r, pendingGift, n)) {
        recordRank(r, RankOp.Gift, pendingGift + 1, n)
        synth.play('coin')
        track()
        phase()
      }
      break
    case 'bargain':
      if (r && journey.eventChoice(r, n)) {
        recordRank(r, RankOp.Event, n)
        track()
        phase()
      }
      break
    case 'campEtch': {
      const entry = journey.enchantText[enchants.indexOf(r!.route.enchant)]
      sheet(
        txt(entry),
        '<p>' + txt(entry, true) + '</p>' + journey.views.pouch(r!, 'etchTarget', p.settings.marks, -1, p.sky.material),
      )
      break
    }
    case 'campCut':
      sheet(tr('campCut'), journey.views.pouch(r!, 'cutFirst', p.settings.marks, -1, p.sky.material))
      break
    case 'cutFirst':
      firstCut = n
      sheet(tr('campSecond'), journey.views.pouch(r!, 'cutSecond', p.settings.marks, n, p.sky.material))
      break
    case 'cutSecond':
    case 'etchTarget':
      if (r && camp(r, a === 'cutSecond' ? [firstCut, n] : [n])) {
        recordRank(r, RankOp.Camp, a === 'cutSecond' ? firstCut : n, a === 'cutSecond' ? n : undefined)
        synth.play('clear')
        track()
        phase()
      }
      break
    case 'start':
      if (tryHeroNeedsReplace) {
        sheet(tr('newRun'), '<p>' + tr('discard') + '</p>',
          btn('startRevealed', tr('confirm'), 'primary') + btn('close', tr('cancel'), 'textbtn'))
        break
      }
      begin()
      break
    case 'startRevealed':
      tryHeroNeedsReplace = false
      begin()
      break
    case 'enter':
      r!.phase = 'play'
      track()
      if (r!.boss) synth.play('boss')
      phase()
      break
    case 'pauseSave':
      sheet(tr('saveStatus'), '<p>' + tr(saveError ? (journal.issue ?? 'saveFail') : 'saved') + '</p>', '', 'check')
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
          journey.tileSvg({ ...piece, spin: 0 }, false, p.settings.marks, p.sky.material) +
          '</div><p>' +
          set('elements', piece.element) +
          (piece.enchant ? ' · ' + txt(journey.enchantText[enchants.indexOf(piece.enchant)], true) : '') +
          '</p>',
      )
      break
    }
    case 'relic':
      relicInfo(n)
      break
    case 'dismissFusionTip':
      p.fusionTip = 2
      if (save.undoProfile) save.undoProfile.fusionTip = 2
      fusionHint = undefined
      persist()
      drawUI()
      break
    case 'fuse':
      if (r && ['route', 'reward', 'shop'].includes(screen) && fuse(r, n)) {
        recordRank(r, RankOp.Fuse, n)
        invalidateUndo()
        const fresh = discoverRecipe(save, n)
        fusionHint = undefined
        p.fusionTip = 2
        synth.play('fusion')
        track()
        drawUI()
        fusionShow!.showFusion(n, fresh, p.workshop.familiar, reduced())
      }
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
      if (rotate(r!, n)) recordRank(r!, RankOp.Rotate, n)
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
        recordRank(r, RankOp.GiveUp)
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
        recordRank(r!, RankOp.Reroll)
        invalidateUndo()
        track()
        drawUI()
      }
      break
    case 'buy': {
      const o = r!.shop[shopIndex]
      if (o.kind === 'enchant' || o.kind === 'remove')
        sheet(tr('pickPiece'), journey.views.pouch(r!, 'buyTarget', p.settings.marks, -1, p.sky.material))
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
      if (sell(r!, n)) recordRank(r!, RankOp.Sell, n)
      invalidateUndo()
      track()
      close()
      drawUI()
      break
    case 'undo':
      undo()
      break
    case 'next':
    case 'endless': {
      const from = Math.floor(r!.round / 3)
      if (a === 'endless') r!.previousEndless = { ...p.endless }
      if (advance(r!) && a !== 'endless') recordRank(r!, RankOp.Next)
      if (a === 'endless') delete r!.ranking
      invalidateUndo()
      track()
      if (Math.floor(r!.round / 3) > from) cut({ kind: 'voyage', from: from % 8 }, phase)
      else phase()
      break
    }
    case 'retry':
      if (r?.ranking?.board === 'weekly') {
        if (!__RANK_ENABLED__) {
          const run = newRun(r.seed, r.hero, r.heat, '', r.pool, false, r.mutation, r.festival)
          run.ranking = { ...r.ranking, actions: [], version: RANK_VERSION, gaps: [] }
          resetRun(run)
          track()
          phase()
          break
        }
        void loadRanks().then(module => {
          if (module && screen === 'end' && save.run === r) beginRankWeek(r.ranking!.key)
        })
        break
      }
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
    case 'film': {
      const clips = r ? highlights(r) : []
      const link = overlay.querySelector<HTMLInputElement>('.duel-link')?.value ?? gameUrl
      if (clips.length === 1) void makeFilm(clips[0], 0, link)
      else if (clips.length) {
        const choices = clips.map((clip, i) => btn('recordFilm',
          tr(clip === r?.replay?.best ? 'best' : 'legendHand') + ' · ' +
          tr('floor').replace('{n}', String(1 + Math.floor(clip.round / 3))) + ' · +' +
          fmt(clip.events[clip.focus].score), i ? 'btn' : 'primary', i)).join('')
        sheet(tr('film'), '<div class="film-actions" data-film-link="' + link + '">' + choices + '</div>', '', 'share')
      }
      break
    }
    case 'recordFilm': {
      const clip = r && highlights(r)[n]
      if (clip) void makeFilm(clip, n, overlay.querySelector<HTMLElement>('[data-film-link]')?.dataset.filmLink)
      break
    }
    case 'lastFilm': {
      const clip = lastHighlight(save)
      if (clip) void makeFilm(clip, -1)
      break
    }
    case 'share':
    case 'printCard':
      void share(a === 'printCard')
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
      p.settings.vibration = p.settings.vibration === 'strong' ? 'off' : p.settings.vibration === 'off' ? 'weak' : 'strong'
      pulse(p.settings.vibration,40)
      persist()
      drawUI()
      break
    case 'colors':
      p.settings.colors = p.settings.colors === 'standard' ? 'redGreen' : p.settings.colors === 'redGreen' ? 'blueYellow' : 'standard'
      persist()
      drawUI()
      break
    case 'leftHand': case 'largeText': case 'highContrast': case 'reducedMotion':
      p.settings[a] = !p.settings[a]
      persist()
      drawUI()
      break
    case 'marks':
      p.settings.marks = !p.settings.marks
      persist()
      drawUI()
      break
    case 'install': {
      const invitation = install.event
      install.event = undefined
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
      if (pendingUpdate) pendingUpdate.postMessage('activate')
      else if (ranks?.updateRequired()) {
        void navigator.serviceWorker?.getRegistration().then(async reg => {
          await reg?.update()
          if (reg?.waiting) reg.waiting.postMessage('activate')
        }).catch(() => {})
      }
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
  const moveTime = Date.now()
  const live = screen === 'play' ? currentFestival(moveTime) : undefined
  // A tab can stay on the board as a new festival opens. Finish loading its payouts before committing a move.
  if (live && !programFor(live)) {
    void loadProgram(live).then(() => {
      if (screen === 'play' && getRun() === r && r.tray[index] === t && !modal && !anim) dropAt(index,x,y)
    }).catch(() => notify(tr('loadFailed')))
    return false
  }
  const before = r.board.slice(),
    oldScore = r.score,
    oldCombo = r.combo,
    oldFuse = r.fuse ?? 0,
    tut = screen === 'tutorial'
  const token = !tut && opponentOf(r)
  let ghost = token ? decodeChallenge(token).scores[r.round] : undefined
  const checkLead = (displayed: number) => {
    if (ghost !== undefined && oldScore <= ghost && displayed > ghost) {
      ghost = undefined
      overtake(app)
    }
  }
  if (screen === 'trial' || screen === 'zen') {
    const width = boardWidth(r)
    const zen = screen === 'zen'
    const calm = zen ? zenMove(r, index, x, y) : null
    const res = zen ? calm!.res : trialMove(currentTrial(), r, y * width + x)!
    const grew = earnBond(save.profile.workshop, res.removed.length, moveTime)
    if (save.undoProfile) earnBond(save.undoProfile.workshop, res.removed.length, moveTime)
    companions?.playReaction(x, y, width, res.lines.length, r.combo, grew)
    if (!zen) checkLead(r.score)
    earnLight(save.profile.sky, 1, res.lines.length)
    if (save.undoProfile) earnLight(save.undoProfile.sky, 1, res.lines.length)
    if (!zen) {
      const attempt = save.modes.trial!
      attempt.moves.push(y * width + x)
      delete attempt.hint
      const event = scheduleForTrial(attempt.id), rating = trialStars(currentTrial(), r)
      if (event) {
        for (const profile of [save.profile,save.undoProfile]) {
          const ledger = profile && reconcile(profile,event,Date.now())
          if (ledger && rating) ledger.stars[attempt.id] = Math.max(ledger.stars[attempt.id] ?? 0,rating)
        }
      } else save.modes.stars[attempt.id] = Math.max(save.modes.stars[attempt.id],rating)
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
      if (r.phase === 'won' || r.phase === 'lost') companions?.react(r.phase === 'won' ? 'win' : 'sad')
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
  const previousLegend = r.replay?.legend
  const res = place(r, index, x, y, tut ? undefined : Date.now())
  if (!res) return false
  if (!tut) recordRank(r, RankOp.Place, index * 64 + y * 8 + x)
  const grew = !tut && earnBond(save.profile.workshop, res.removed.length, moveTime)
  companions?.playReaction(x, y, boardWidth(r), res.lines.length, r.combo, grew, {
    bloom: !!res.blooms?.length,
    blast: res.blast !== undefined,
    armed: r.hero === 'sapper' && oldFuse < fuseLength && r.fuse === fuseLength,
  })
  if (feather >= 0 && !r.items.includes('phoenix'))
    journey.pulsePotion(screenEl, feather, save.profile.settings.speed)
  for (const i of res.drop) before[i] = { ...t, piece: t.id, born: r.turn - 1 }
  selected = -1
  aim = -1
  if (!tut) {
    const now = moveTime, e = live
    if (e) {
      const matching = e.id === r.festival?.id
      earn(save.profile,e,programFor(e),matching ? res : { ...res, drops: 0, dropChain: 0 },now)
      if (matching && res.drops) showHarvest(e,res.drops * e.tokensPerCell,res.dropChain ?? 1)
    }
    track()
  }
  const used = screenEl.querySelector<HTMLElement>('[data-tile="' + index + '"]')!
  used.replaceChildren()
  used.classList.add('empty')
  used.classList.remove('chosen')
  heatGlow(r.combo)
  const finishMove = () => {
    anim = null
    if (tut) return nextLesson()
    checkLead(r.score)
    if (r.phase === 'lost') synth.play('lose')
    if (r.boss && r.clearPending) cut({ kind: 'keeper', r }, phase)
    else phase()
  }
  const highlight = r.replay?.legend
  if (!tut && highlight && highlight !== previousLegend) {
    synth.play('place')
    synth.play('clear', r.combo)
    pulse(save.profile.settings.vibration,[38, 24, 65])
    board!.effect(res, before, reduced() ? 180 : 2100)
    cut({ kind: 'legend', clip: highlight }, finishMove)
    return true
  }
  anim = journey.brew(
    screenEl,
    board!,
    synth,
    r,
    res,
    before,
    oldScore,
    oldCombo,
    oldFuse,
    save.profile.settings.speed,
    save.profile.settings.vibration,
    finishMove,
    ghost !== undefined ? checkLead : undefined,
  )
  return true
}
function showHarvest(e: Schedule, count: number, chain: number) {
  const badge = document.createElement('div')
  badge.className = 'harvest' + (chain > 1 ? ' chain' : '')
  badge.setAttribute('role','status')
  badge.innerHTML = tokenArt(e) + wordsFor(e).currency[lng] + ' +' + count + (chain > 1 ? ' · ' + fw('chain') + ' ×' + chain : '')
  screenEl.querySelector('.boardframe')?.append(badge)
  if (chain > 1) synth.play('coin')
  setTimeout(() => badge.remove(),1300)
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
    est.innerHTML = previewReadout(res, (res.lines.length || res.blast !== undefined)
      ? screen === 'zen'
        ? tr('lineTotal') + ' +' + res.lines.length
        : tr('lineScore') + ' +' + fmt(res.score)
      : '')
  } else {
    board!.preview()
    est.textContent = ''
  }
}
let labelPress: { id: number; x: number; y: number; clock: ReturnType<typeof setTimeout> } | undefined
let holdLabel: HTMLElement | undefined
function clearLabelPress() {
  clearTimeout(labelPress?.clock)
  labelPress = undefined
}
app.addEventListener('pointerdown', (e) => {
  companions?.activity()
  consumedGesture = false
  synth.unlock()
  if (anim) {
    e.preventDefault()
    consumedGesture = true
    anim.end()
    return
  }
  holdLabel?.remove()
  if (drag || e.button !== 0) return
  const labelledButton = (e.target as Element).closest<HTMLElement>('button[data-hold-label], button.label-on-hold, button.iconbtn[title], a.btn[title]')
  const label = labelledButton?.getAttribute('aria-label')
  if (label && labelledButton && !labelledButton.hasAttribute('disabled')) {
    clearLabelPress()
    const clock = setTimeout(() => {
      if (!labelledButton.isConnected) return
      consumedGesture = true
      holdLabel = document.createElement('div')
      holdLabel.className = 'hold-label'
      holdLabel.setAttribute('aria-hidden', 'true')
      holdLabel.textContent = label
      app.append(holdLabel)
      const message = holdLabel
      setTimeout(() => message.remove(), 2200)
    }, 500)
    labelPress = { id: e.pointerId, x: e.clientX, y: e.clientY, clock }
  }
  if (modal) return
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
  if ((e.target as Element).closest('[data-tile],.atlas-node,[data-hold-label],.label-on-hold,.iconbtn[title],a.btn[title]')) e.preventDefault()
})
window.addEventListener('pointermove', (e) => {
  if (labelPress?.id === e.pointerId && Math.hypot(e.clientX - labelPress.x, e.clientY - labelPress.y) > 8)
    clearLabelPress()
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
  if (labelPress?.id === e.pointerId) clearLabelPress()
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
window.addEventListener('pointercancel', (e) => {
  if (labelPress?.id === e.pointerId) clearLabelPress()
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
    void dispatch(b.dataset.act!, Number(b.dataset.n ?? 0))
    return
  }
  if (el.classList.contains('shade')) {
    backSheet()
    return
  }
  if (el === board?.el) {
    const width = boardWidth(getRun()!)
    const rect = board.el.getBoundingClientRect(),
      x = Math.floor((width * (e.clientX - rect.left)) / rect.width),
      y = Math.floor((width * (e.clientY - rect.top)) / rect.height)
    if (x < 0 || y < 0 || x >= width || y >= width) return
    if (aim >= 0) {
      targeted(y * width + x)
      return
    }
    const r = getRun(),
      piece = r?.tray[selected],
      hit = y * width + x
    if (r && piece) {
      if (tapPreview && tapPreview.cells.includes(hit)) {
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
            ? screen === 'tutorial' ? null : nearestPlacement(r, piece, x, y)
            : { x: lessonAnchor % 8, y: lessonAnchor >> 3 }
        if (!pos) {
          tapPreview = null
          board.preview()
          screenEl.querySelector('#estimate')!.textContent = ''
          screenEl.querySelector('#hint')!.textContent = tr('firstTap')
          notify(tr('invalid'))
          return
        }
        const res = evaluate(r, piece, pos.x, pos.y)
        tapPreview = { ...pos, cells: res.drop }
        board.preview(piece, res)
        screenEl.querySelector('#estimate')!.innerHTML = previewReadout(res,
          screen === 'zen'
            ? res.lines.length
              ? tr('lineTotal') + ' +' + res.lines.length
              : ''
            : '+' + fmt(res.score))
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
    action('hero', (hero + (dx < 0 ? 1 : alchemists.length - 1)) % alchemists.length)
    setTimeout(() => {
      consumedGesture = false
    }, 0)
  }
})
document.addEventListener('keydown', (e) => {
  companions?.activity()
  if (revealingHero !== undefined && e.key === 'Tab') {
    const buttons = [...overlay.querySelectorAll<HTMLButtonElement>('.hero-reveal button')]
    e.preventDefault()
    buttons[document.activeElement === buttons[0] ? 1 : 0]?.focus()
    return
  }
  if (!modal && screen === 'choose' && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault()
    action('hero', (hero + (e.key === 'ArrowRight' ? 1 : alchemists.length - 1)) % alchemists.length)
  }
  if (e.key === 'Escape' && (modal || screen !== 'home')) navigateBack()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save.visits.lastActive = Date.now()
    stopDrag()
    anim?.end()
    if (overlay.querySelector('.film-work progress')) filmJob?.abort()
    synth.pause()
    persist()
    if (screen === 'play') pause()
  } else {
    resumeVisit()
  }
})
export function resumeVisit() {
  welcome ||= welcomeDue(save, Date.now())
  save.visits.lastActive = Date.now()
  persist()
  void refreshFestival()
  if (save.profile.daily.day !== dayKey() || (screen === 'home' && welcome)) drawUI()
  else showHeroReveal()
}
function rollover() {
  const now = Date.now()
  setTimeout(
    () => {
      if (!document.hidden) {
        visit(save)
        persist()
        if (screen === 'home' || screen === 'tasks' || screen === 'road' || screen === 'looks') drawUI()
        if (ranks) void ranks.probe()
      }
      rollover()
    },
    Date.parse(dayKey(now) + 'T16:00:00Z') - now + 25,
  )
}
rollover()
let observedFestival = currentFestival()?.id, observedDay = dayKey()
async function refreshFestival() {
  const now = Date.now(), live = currentFestival(now), day = dayKey(now)
  const changed = observedFestival !== live?.id || observedDay !== day
  observedFestival = live?.id
  observedDay = day
  updateFestivals(now)
  const attempt = save.modes.trial
  if (screen === 'trial' && attempt && !canStartTrial(attempt.id, attempt)) {
    for (const button of screenEl.querySelectorAll('[data-act="trialReset"], [data-act="openTrial"]')) button.remove()
  }
  if (changed) {
    persist()
    if (live) await loadProgram(live).catch(() => {})
    if (!anim && !drag && ['home','festival','trials','play'].includes(screen)) drawUI()
  }
  for (const el of screenEl.querySelectorAll<HTMLElement>('time[data-end]')) {
    const event = schedules.find(e => e.id === Number(el.dataset.end))
    if (!event) continue
    el.textContent = clockFace(event,now)
    const label = fw('left') + ' ' + countdown(event,now)
    el.setAttribute('aria-label', label)
    if (el.closest('.feast-banner') instanceof HTMLButtonElement)
      el.closest('.feast-banner')!.setAttribute('aria-label', wordsFor(event).name[lng] + ' · ' + label)
  }
}
function scheduleTick() {
  const now = Date.now(), edges = schedules.flatMap(e => [Date.parse(e.start),Date.parse(e.end)]).filter(t => t > now)
  const delay = Math.min(60000 - now % 60000, ...edges.map(t => t-now))
  setTimeout(() => { if (!document.hidden) void refreshFestival(); scheduleTick() },delay)
}
scheduleTick()
window.addEventListener('hashchange', openFragment)
if (location.hash.startsWith('#c=')) openFragment()
else if (query.has('daily')) {
  history.replaceState(history.state, '', location.pathname)
  void dispatch('daily', 0)
}
else { syncHistory(); if (!showHeroReveal()) maybeInstall() }
if (__RANK_ENABLED__) {
  try {
    if (localStorage.getItem('blockalchemy-rank')) void loadRanks()
  } catch { /* private storage may be unavailable */ }
}
