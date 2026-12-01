import './ui/style.css'
import {
  claim,
  encode,
  fresh,
  metrics,
  migrate,
  poolFor,
  seen,
  selectTheme,
  sync,
  today,
  type Save,
} from './core/profile'
import { alchemists, bosses, dayKey, enchants, potions, type Result, type Run } from './core/model'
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
import { form } from './core/shapes'
import { relics } from './core/relics'
import { enchantText, potionText, relicText } from './i18n/catalog'
import { Synth } from './audio/synth'
import { Board } from './render/board'
import { icon, relicIcon, tileSvg } from './render/art'
import * as v from './ui/views'
import { btn, fmt, set, tr, txt, type Screen } from './ui/views'
const storageKey = 'blockalchemy.save'
let save: Save
try {
  save = migrate(localStorage.getItem(storageKey))
} catch {
  save = fresh()
}
const app = document.querySelector<HTMLElement>('#app')!
const synth = new Synth()
app.innerHTML =
  '<div class="sky" aria-hidden="true"></div><article class="shell"><div class="bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="screen"></div><div id="overlay"></div><div id="toast" role="status"></div><div id="update"></div></article>'
const screenEl = document.querySelector<HTMLElement>('#screen')!,
  overlay = document.querySelector<HTMLElement>('#overlay')!,
  toast = document.querySelector<HTMLElement>('#toast')!
let screen: Screen = 'home',
  previous: Screen = 'home',
  hero = 0,
  heat = 0,
  tab = 0,
  daily = false,
  training: Run | null = null,
  lessonBack = false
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
const getRun = () => (screen === 'tutorial' ? training : save.run)
function notify(msg: string) {
  toast.textContent = msg
  toast.classList.add('show')
  clearTimeout(toastClock)
  toastClock = setTimeout(() => toast.classList.remove('show'), 2200)
}
function persist() {
  try {
    localStorage.setItem(storageKey, encode(save))
    saveError = false
  } catch {
    saveError = true
    notify(tr('saveFail'))
  }
}
function track() {
  const r = save.run
  if (!r) return
  const p = save.profile
  if (r.boss) seen(p, 2, bosses.indexOf(r.boss))
  seen(p, 3, alchemists.indexOf(r.hero))
  for (const it of r.relics) seen(p, 0, it.id)
  for (const o of r.shop) {
    if (o.kind === 'relic') seen(p, 0, o.id)
    if (o.kind === 'enchant') seen(p, 1, o.id)
  }
  sync(save)
  persist()
}
function close() {
  if (!modal) return
  overlay.replaceChildren()
  modal = false
  screenEl.inert = false
  returnFocus?.focus({ preventScroll: true })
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
  screen = next
  drawUI()
}
function phase() {
  if (!save.run) {
    go('home')
    return
  }
  const p = save.run.phase
  go(p === 'lost' || p === 'won' ? 'end' : p)
}
function drawUI() {
  stopDrag()
  board?.destroy()
  board = undefined
  const p = save.profile,
    r = getRun()
  if (p.daily.day !== dayKey()) {
    p.daily = today()
    persist()
  }
  v.language(p.settings.language)
  document.documentElement.lang = v.lng ? 'en' : 'zh-Hant-TW'
  document.title = tr('title') + ' · Blockalchemy'
  synth.game = ['play', 'shop', 'intro', 'tutorial'].includes(screen)
  synth.sound = p.settings.sound
  synth.music = p.settings.music
  screenEl.className = 'view v-' + screen
  app.dataset.theme = String(p.theme)
  let html = ''
  switch (screen) {
    case 'home':
      html = v.home(save)
      break
    case 'choose':
      html = v.choose(save, hero, heat)
      break
    case 'intro':
      html = v.intro(r!)
      break
    case 'play':
    case 'tutorial':
      html = v.game(
        save,
        r!,
        screen === 'tutorial',
        aim >= 0
          ? tr(r!.items[aim] === 'turn' ? 'tapTray' : 'tapBoard')
          : selected >= 0
            ? tr('position')
            : '',
      )
      break
    case 'shop':
      html = v.shop(r!, !!save.undo && !r!.boss && r!.items.includes('sand'))
      break
    case 'end':
      html = v.result(save, r!)
      break
    case 'settings':
      html = v.settings(save)
      break
    case 'bag':
      html = v.bar(tr('bag')) + '<div class="scroll">' + v.pouch(r!, '', p.settings.marks) + '</div>'
      break
    default:
      html = v.library(screen, save, tab)
  }
  screenEl.innerHTML = html
  const el = document.querySelector<HTMLCanvasElement>('#board')
  if (el && r) {
    board = new Board(el, r, p.theme, p.settings.marks)
    if (screen === 'tutorial') {
      board.hint = [46, 47]
      board.draw()
    }
  }
  if (selected >= 0) screenEl.querySelector('[data-tile="' + selected + '"]')?.classList.add('chosen')
  document.querySelector('#update')!.innerHTML = pendingUpdate ? btn('update', tr('updated'), 'pill') : ''
}
function startTraining() {
  training = newRun(12)
  training.phase = 'play'
  training.target = 99999
  training.tray = [{ id: 0, shape: 1, element: 1, spin: 0 }, null, null]
  for (let i = 40; i < 46; i++) training.board[i] = { element: 1, piece: -2, born: 0 }
  go('tutorial')
}
function afterLesson() {
  close()
  save.profile.tutorial = true
  persist()
  training = null
  if (lessonBack) {
    lessonBack = false
    go('settings')
  } else if (daily) begin()
  else go('choose')
}
function launch(isDaily: boolean, force = false) {
  daily = isDaily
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
  else if (daily) begin()
  else go('choose')
}
function begin() {
  const p = save.profile,
    seed = crypto.getRandomValues(new Uint32Array(1))[0]
  save.run = newRun(seed, alchemists[hero], heat, daily ? dayKey() : '', poolFor(p))
  save.undo = null
  save.undoProfile = null
  save.prior = null
  save.awarded = false
  save.sandEarned = 0
  save.unlocks = []
  track()
  phase()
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
  const prefs = save.profile.settings
  save.profile = save.undoProfile
  save.profile.settings = prefs
  save.run = old
  save.prior = metrics(old)
  save.awarded = old.clears >= 24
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
  const entry = potionText[potions.indexOf(item)]
  sheet(
    txt(entry),
    '<p>' + txt(entry, true) + '</p>',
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
    v.tag('gem', set('rarity', relics[it.id].rarity)) +
      '<p>' +
      txt(relicText[it.id], true) +
      '</p>' +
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
    invalidateUndo()
    aim = -1
    synth.play('clear')
    track()
    phase()
  } else notify(tr('noTarget'))
}
function purchase(target?: number) {
  const r = save.run!
  if (!buy(r, shopIndex, target)) {
    notify(tr('unavailable'))
    return
  }
  invalidateUndo()
  synth.play('coin')
  track()
  close()
  drawUI()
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
    (o.kind === 'relic' ? v.tag('gem', set('rarity', relics[o.id].rarity)) : '') +
      '<p>' +
      v.offerDesc(o) +
      '</p>',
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
function tileInfo(i: number) {
  const r = getRun()!,
    t = r.tray[i]
  if (!t || !visible(r, i)) return
  if (aim >= 0 && r.items[aim] === 'turn') {
    targeted(i)
    return
  }
  sheet(
    set('elements', t.element) + ' · ' + tr('piece'),
    '<div class="tilepreview">' +
      tileSvg(t, r.boss === 'mirror', save.profile.settings.marks) +
      '</div><p>' +
      v.tileDescription(t) +
      '</p>',
    btn('selectTile', tr('place'), 'primary', i) +
      (canTurn(r, t) ? btn('rotate', icon('rotate') + tr('rotate'), 'btn', i) : ''),
    'grid',
  )
}
async function share() {
  const r = save.run!
  const floorProgress = Array.from(
    { length: 8 },
    (_, i) => ['⬜', '🟦', '🟨', '🟩'][Math.max(0, Math.min(3, r.clears - i * 3))],
  ).join('')
  const text =
    tr('shareName') +
    ' ' +
    r.daily +
    ' 🧪 ' +
    v.floor(r) +
    ' · ' +
    tr('best') +
    ' ' +
    fmt(r.best) +
    ' ' +
    floorProgress
  const url = location.origin + location.pathname
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') return
  }
  try {
    await navigator.clipboard.writeText(text + ' ' + url)
    notify(tr('copied'))
  } catch {
    sheet(tr('copy'), '<textarea readonly id="sharetext"></textarea>')
    const el = document.querySelector<HTMLTextAreaElement>('#sharetext')!
    el.value = text + ' ' + url
    el.select()
  }
}
function action(a: string, n: number) {
  const r = getRun(),
    p = save.profile
  switch (a) {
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
      go(screen === 'settings' || screen === 'bag' ? previous : 'home')
      break
    case 'tasks':
    case 'codex':
    case 'looks':
    case 'awards':
    case 'stats':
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
    case 'afterLesson':
      afterLesson()
      break
    case 'hero':
      hero = n
      drawUI()
      break
    case 'heat':
      heat = Math.min(p.heat, Math.max(0, heat + n))
      drawUI()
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
          tileSvg({ ...piece, spin: 0 }) +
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
      if (it === 'redraw') targeted(0)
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
        sheet(tr('pickPiece'), v.pouch(r!, 'buyTarget', p.settings.marks))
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
      advance(r!)
      invalidateUndo()
      track()
      phase()
      break
    case 'retry':
      endSession()
      launch(false)
      break
    case 'finish':
      endSession()
      break
    case 'share':
      void share()
      break
    case 'claim':
      if (claim(p, n)) invalidateUndo()
      persist()
      drawUI()
      break
    case 'theme':
      if (selectTheme(p, n)) invalidateUndo()
      persist()
      drawUI()
      break
    case 'tab':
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
    case 'marks':
      p.settings.marks = !p.settings.marks
      persist()
      drawUI()
      break
    case 'update':
      persist()
      pendingUpdate?.postMessage('activate')
      break
  }
}
function settle(r: Run, res: Result, before: Run['board'], oldScore: number) {
  const tut = screen === 'tutorial',
    duration = (res.lines.length || res.triggers.length ? 1050 : 260) / save.profile.settings.speed
  const eq = document.querySelector<HTMLElement>('#equation')!,
    score = document.querySelector<HTMLElement>('#score')
  const prefix = res.triggers.length ? '<small id="proc"></small>' : ''
  eq.className = 'visible'
  eq.innerHTML =
    prefix +
    '<span class="equation-factors"><span><small>' +
    tr('power') +
    '</small><b id="power"></b></span> <i>×</i> <span><small>' +
    tr('mult') +
    '</small><b id="factor"></b></span></span><strong id="points"></strong>'
  const power = eq.querySelector<HTMLElement>('#power')!,
    factor = eq.querySelector<HTMLElement>('#factor')!,
    points = eq.querySelector<HTMLElement>('#points')!
  board?.effect(res, before, duration)
  if (res.lines.length >= 2) screenEl.classList.add('impact')
  let frame = 0,
    fired = -1,
    done = false
  const start = performance.now()
  const end = () => {
    if (done) return
    done = true
    cancelAnimationFrame(frame)
    anim = null
    if (tut) {
      if (res.lines.length) {
        drawUI()
        sheet(
          tr('lesson2'),
          '<p>' + tr('lesson3') + '</p>',
          btn('afterLesson', tr(lessonBack ? 'back' : daily ? 'begin' : 'selectHero'), 'primary'),
          'award',
        )
      } else startTraining()
      return
    }
    if (r.phase === 'shop' || r.phase === 'won') synth.play('win')
    if (r.phase === 'lost') synth.play('lose')
    phase()
  }
  anim = { end }
  const tick = (now: number) => {
    const f = Math.min(1, (now - start) / duration),
      step = f * (res.triggers.length + 1.2),
      k = Math.min(res.triggers.length - 1, Math.floor(step))
    if (k > fired) {
      const id = res.triggers[k]
      screenEl.querySelectorAll('.proc').forEach((el) => el.classList.remove('proc'))
      screenEl.querySelector('[data-relic="' + id + '"]')?.classList.add('proc')
      const name = document.querySelector('#proc')
      if (name) name.textContent = txt(relicText[id]) + ' ✦'
      const from = res.trace?.[k],
        to = res.trace?.[k + 1],
        slot = screenEl.querySelector('[data-relic="' + id + '"]')
      if (from && to && slot) {
        const isPower = from.chips !== to.chips,
          delta = isPower
            ? to.chips - from.chips
            : to.mult !== from.mult
              ? to.mult - from.mult
              : to.coins !== from.coins
                ? to.coins - from.coins
                : to.charged
        const spark = document.createElement('span')
        spark.className = 'flying'
        spark.textContent = '+' + fmt(delta)
        eq.append(spark)
        const a = slot.getBoundingClientRect(),
          b = (isPower ? power : factor).getBoundingClientRect(),
          target = eq.getBoundingClientRect()
        spark.style.left = b.left - target.left + 'px'
        spark.style.top = b.top - target.top + 'px'
        const flight = spark.animate(
          [
            { transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)', opacity: 1 },
            { transform: 'translate(0,0)', opacity: 0 },
          ],
          { duration: Math.min(360, duration / (res.triggers.length + 1)), easing: 'ease-out' },
        )
        flight.onfinish = () => spark.remove()
      }
      synth.play('relic')
      fired = k
    }
    const prev = res.trace?.[k],
      next = res.trace?.[k + 1],
      progress = Math.min(1, step - k)
    power.textContent = fmt(
      prev && next ? Math.round(prev.chips + (next.chips - prev.chips) * progress) : res.chips,
    )
    factor.textContent = fmt(prev && next ? prev.mult + (next.mult - prev.mult) * progress : res.mult)
    const rolling = Math.round(res.score * (1 - (1 - f) ** 2))
    points.textContent = '+' + fmt(rolling)
    if (score) score.textContent = fmt(oldScore + rolling)
    if (f < 1) frame = requestAnimationFrame(tick)
    else end()
  }
  frame = requestAnimationFrame(tick)
}
function dropAt(index: number, x: number, y: number) {
  const r = getRun()!,
    t = r.tray[index]
  if (!t || !legal(r, t, x, y)) return false
  const before = r.board.slice(),
    oldScore = r.score,
    tut = screen === 'tutorial'
  if (!tut) {
    save.undo = structuredClone(r)
    save.undoProfile = structuredClone(save.profile)
  }
  const res = place(r, index, x, y)
  if (!res) return false
  for (const i of res.drop) before[i] = { ...t, piece: t.id, born: r.turn - 1 }
  selected = -1
  aim = -1
  synth.play('place')
  if (res.lines.length) synth.play('clear', r.combo)
  if (save.profile.settings.vibration && navigator.vibrate) navigator.vibrate(res.lines.length ? 28 : 12)
  if (!tut) track()
  settle(r, res, before, oldScore)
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
function stopDrag() {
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
    cell = box.width / 8
  const left = e.clientX - (s.w * cell) / 2,
    top = e.clientY - (1.5 + s.h) * cell
  d.x = Math.round((left - box.left) / cell)
  d.y = Math.round((top - box.top) / cell)
  // Clamp the grab offset at screen edges so the bottom and side cells remain reachable.
  if (e.clientX >= box.left - cell * 0.5 && e.clientX <= box.right + cell * 0.5)
    d.x = Math.min(8 - s.w, Math.max(0, d.x))
  if (e.clientY >= box.bottom + 0.9 * cell && e.clientY <= box.bottom + 4 * cell)
    d.y = Math.min(
      8 - s.h,
      Math.max(d.y, Math.round(((e.clientY - box.bottom - cell) * 0.7) / cell) + 7 - s.h),
    )
  if (d.ghost) {
    d.ghost.style.left = left + 'px'
    d.ghost.style.top = top + 'px'
    d.ghost.style.width = cell * s.w + 'px'
    d.ghost.style.height = cell * s.h + 'px'
  }
  const valid = legal(r, t, d.x, d.y)
  const est = document.querySelector<HTMLElement>('#estimate')!
  if (valid) {
    const res = evaluate(r, t, d.x, d.y)
    board!.preview(t, res)
    est.textContent = res.lines.length ? tr('lineScore') + ' +' + fmt(res.score) : ''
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
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]')
  if (!el || !board || el.hasAttribute('disabled')) return
  const i = Number(el.dataset.tile)
  if (aim >= 0) {
    if (getRun()!.items[aim] === 'turn') targeted(i)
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
})
window.addEventListener('pointermove', (e) => {
  const d = drag
  if (!d || e.pointerId !== d.id || !board) return
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return
  if (!d.moved) {
    d.moved = true
    d.ghost = document.createElement('div')
    d.ghost.className = 'ghost'
    d.ghost.innerHTML = d.button.innerHTML
    document.body.append(d.ghost)
    d.button.classList.add('dragging')
  }
  project(e, d)
})
window.addEventListener('pointerup', (e) => {
  const d = drag
  if (!d || e.pointerId !== d.id) return
  consumedGesture = true
  if (!d.moved) {
    stopDrag()
    tileInfo(d.index)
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
    const effect = g.animate(
      [
        { opacity: 0.8 },
        {
          left: box.left + box.width / 2 + 'px',
          top: box.top + box.height / 2 + 'px',
          transform: 'scale(.15)',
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
  else notify(tr('invalid'))
})
window.addEventListener('pointercancel', () => {
  stopDrag()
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
    const rect = board.el.getBoundingClientRect(),
      x = Math.floor((8 * (e.clientX - rect.left)) / rect.width),
      y = Math.floor((8 * (e.clientY - rect.top)) / rect.height)
    if (aim >= 0) {
      targeted(y * 8 + x)
      return
    }
    if (selected >= 0 && !dropAt(selected, x, y)) notify(tr('invalid'))
  }
  if (e.detail === 0 && el.closest('[data-tile]'))
    tileInfo(Number(el.closest<HTMLElement>('[data-tile]')!.dataset.tile))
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
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (anim) anim.end()
    else if (modal) close()
    else if (screen === 'play') pause()
    else if (screen !== 'tutorial' && screen !== 'home') action('back', 0)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopDrag()
    anim?.end()
    synth.pause()
    persist()
    if (screen === 'play') pause()
  } else if (save.profile.daily.day !== dayKey()) drawUI()
})
window.addEventListener('pagehide', persist)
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
drawUI()
