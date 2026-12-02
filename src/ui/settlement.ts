import { isClear } from '../core/game'
import { fuseMeter } from './heroBattle'
import { fuseLength } from '../core/model'
import { pulse } from './haptics'
import type { Settings } from '../core/profile'
import { Synth } from '../audio/synth'
import { releaseCanvas } from '../render/canvas'
import type { Gem, Result, Run, ScoreStep } from '../core/model'
import { relicText } from '../i18n/catalog'
import { Board } from '../render/board'
import { particles } from '../render/particles'
import { chainLabel, instrumentFormula, portrait, restingMood } from './battle'
import { fmt, nearGoal, tr, txt } from './views'

function flightLabel(from: ScoreStep, to: ScoreStep) {
  const parts = []
  if (to.chips !== from.chips) parts.push('+' + fmt(to.chips - from.chips) + ' ' + tr('power'))
  if (to.addMult) parts.push('+' + fmt(to.addMult) + ' ' + tr('mult'))
  if (to.factor !== 1) parts.push('×' + fmt(to.factor))
  if (to.coins !== from.coins) parts.push('+' + fmt(to.coins - from.coins) + ' ' + tr('gold'))
  if (to.charged > 0) parts.push('+' + fmt(to.charged) + ' ' + tr('charge'))
  return parts.join(' · ')
}

export function brew(
  view: HTMLElement,
  board: Board,
  synth: Synth,
  r: Run,
  res: Result,
  gems: (Gem | null)[],
  oldScore: number,
  oldCombo: number,
  oldFuse: number,
  speed: number,
  strength: Settings['vibration'],
  finish: () => void,
  onScore?: (score: number) => void,
) {
  const get = (s: string) => view.querySelector<HTMLElement>(s)!
  const ledger = get('#equation'),
    math = get('#math'),
    proc = get('#proc'),
    score = get('#score')
  const stage = get('#spectacle'),
    wallet = view.querySelector<HTMLElement>('#wallet')
  const track = view.querySelector<HTMLElement>('.track i')
  const hud = get('.hud'),
    caption = get('#score-caption')
  get('#steps b').textContent = fmt(r.steps)
  get('#chain').innerHTML = chainLabel(r)
  get('#hint').textContent = ''
  const cleared = isClear(res)
  const blast = res.blast !== undefined
  const fuse = view.querySelector('.sapper-fuse')
  if (fuse) {
    fuse.outerHTML = fuseMeter(r, blast ? 0 : oldFuse)
    view.toggleAttribute('data-sapper-armed', r.fuse === fuseLength)
  }
  const lines = res.lines.length,
    win = !r.boss && (r.phase === 'shop' || r.phase === 'won' || r.phase === 'reward')
  get('#pilot').innerHTML = portrait(r, lines >= 2 ? 'cheer' : restingMood(r))
  if (r.boss && (lines >= 2 || res.score >= Math.min(1000, Math.ceil(r.target * 0.25))))
    view.querySelector('.keeper-key')?.classList.add('struck')
  const broken = oldCombo > 0 && r.combo === 0
  const length = win
    ? 1200
    : cleared
      ? 1130
      : Math.max(broken ? 720 : 230, res.triggers.length * 120 + (res.triggers.length ? 320 : 0))
  const bonus = win ? Math.min(5, r.steps) : 0
  const scoreBeat = Math.max(cleared ? 260 : 50, 70 + (res.triggers.length - 1) * 120)
  const tier = res.score < 100 ? 0 : res.score < 1000 ? 1 : res.score < 10000 ? 2 : 3
  const motion =
    !view.closest('[data-reduced-motion]') && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const paint = motion ? particles(view, gems, res, win, bonus) : undefined
  const haptic = (pattern: number | number[]) => {
    pulse(strength,pattern)
  }
  haptic(blast && motion ? [24, 18, 42] : tier === 3 ? [38, 24, 65] : lines >= 2 ? [22, 24, 35] : lines ? 22 : 9)
  synth.play('place')
  if (cleared) synth.play('clear', r.combo)
  if (broken) synth.play('rest')
  board.effect(res, gems, length / speed)
  view.style.setProperty('--beat', 120 / speed + 'ms')
  view.style.setProperty('--show-speed', String(speed))
  ledger.classList.add('visible')
  if (motion && (blast || lines > 1 || tier === 3)) view.classList.add('impact')
  view.toggleAttribute('data-detonating', blast)
  stage.innerHTML =
    '<div class="brew-banner" hidden><i></i><div><strong></strong><small></small></div><i></i></div>' +
    '<b class="score-float tier-' +
    tier +
    '" hidden>+' +
    fmt(res.score) +
    '</b>'
  const banner = get('.brew-banner'),
    title = banner.querySelector('strong')!,
    sub = banner.querySelector('small')!
  const float = get('.score-float')
  const combo = tr('combo') + ' ×' + fmt(r.combo)
  const multi = lines >= 2 ? tr(lines === 2 ? 'double' : lines === 3 ? 'triple' : 'quad') : ''
  function headline(label: string, secondary = '', style = '') {
    if (title.textContent === label) return
    banner.className = 'brew-banner ' + style
    title.textContent = label
    sub.textContent = secondary
    banner.hidden = false
  }
  function fire(i: number) {
    const id = res.triggers[i],
      slot = view.querySelector<HTMLElement>('[data-relic="' + id + '"]')
    const from = res.trace![i],
      to = res.trace![i + 1]
    math.innerHTML = instrumentFormula(to.chips, to.mult)
    proc.textContent = txt(relicText[id])
    if (slot) {
      slot.classList.add('proc')
      const spark = document.createElement('b')
      spark.className = 'flying'
      spark.textContent = flightLabel(from, to)
      view.append(spark)
      const a = slot.getBoundingClientRect(),
        b = ledger.getBoundingClientRect(),
        bounds = view.getBoundingClientRect()
      const x = a.left + a.width / 2,
        y = a.top
      spark.style.left = x - bounds.left + 'px'
      spark.style.top = y - bounds.top + 'px'
      const dest = 'translate(' + (b.left + b.width / 2 - x) + 'px,' + (b.top - y) + 'px)'
      const flight = spark.animate(
        [
          { transform: 'translate(-18%,0)', opacity: 1 },
          { transform: 'translate(-18%, -14px)', opacity: 1, offset: 0.32 },
          { transform: dest, opacity: 0.1 },
        ],
        { duration: 340 / speed, easing: 'ease-in' },
      )
      flight.onfinish = () => spark.remove()
    }
    synth.play('relic', i)
  }
  const base = res.trace![0]
  math.innerHTML = res.triggers.length
    ? instrumentFormula(base.chips, base.mult)
    : instrumentFormula(res.chips, res.mult)
  proc.textContent = ''
  const start = performance.now()
  let frame = 0,
    fired = 0,
    won = false,
    credited = -1,
    ended = false
  const end = () => {
    if (ended) return
    ended = true
    cancelAnimationFrame(frame)
    const layer = view.querySelector<HTMLCanvasElement>('.particle-layer')
    if (layer) {
      releaseCanvas(layer)
      layer.remove()
    }
    if (r.boss && r.clearPending) get('#pilot').innerHTML = portrait(r, 'victory')
    if (win && !won) synth.play('win')
    finish()
  }
  const tick = (now: number) => {
    const ms = Math.min(length, (now - start) * speed),
      f = ms / length
    paint?.(f, ms)
    while (fired < res.triggers.length && ms >= 65 + fired * 120) fire(fired++)
    const perfectBeat = res.perfect && ms >= (multi || r.combo >= 2 ? (win ? 405 : 730) : 200)
    if (win && ms >= 610) headline(tr('cleared'), bonus ? tr('stepCoins') + ' ×' + bonus : '', 'victory')
    else if (perfectBeat) headline(tr('perfect'), '', 'perfect')
    else if (blast && ms >= 90) headline(tr('detonated'), '', 'multi')
    else if (res.blooms?.length && ms >= 115) headline(tr('bloom'), '+' + fmt(res.blooms.length), 'chain')
    else if (lines && ms >= 115) {
      if (multi) headline(multi, r.combo >= 2 ? combo : '', 'multi')
      else if (r.combo >= 2) headline(combo, '', 'chain')
    } else if (broken) headline(tr('comboRest'), '', 'rest')
    if (res.score && ms >= scoreBeat) float.hidden = false
    const collected = Math.min(1, Math.max(0, win ? (ms - 190) / 420 : (f - 0.34) / 0.48))
    const value = oldScore + Math.round(res.score * (1 - (1 - collected) ** 2))
    score.textContent = fmt(value)
    onScore?.(value)
    if (track) track.style.width = Math.min(100, (100 * value) / Number(track.parentElement?.dataset.scale || r.target)) + '%'
    const near = !!track && nearGoal(r, value)
    hud.classList.toggle('near', near)
    caption.textContent = near ? tr('near').replace('{n}', fmt(r.target - value)) : ''
    if (collected > 0 && res.score) score.classList.add('collect')
    if (win && ms >= 610) {
      if (!won) {
        won = true
        get('#pilot').innerHTML = portrait(r, 'victory')
        synth.play('win')
        haptic([24, 32, 42, 35, 74])
      }
      const n = Math.min(bonus, Math.max(0, 1 + Math.floor((ms - 890) / 66)))
      if (n !== credited) {
        if (n > 0) synth.play('coin')
        credited = n
        if (wallet) wallet.textContent = fmt(r.gold - bonus + n)
        get('#steps b').textContent = fmt(r.steps - n)
      }
    }
    if (f < 1) frame = requestAnimationFrame(tick)
    else end()
  }
  frame = requestAnimationFrame(tick)
  return { end }
}
