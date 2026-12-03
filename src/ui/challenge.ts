import { decodeChallenge, isExhibition, verdict, type Challenge, type LinkError } from '../core/challenge'
import type { Run } from '../core/model'
import type { Save } from '../core/profile'
import { heroText } from '../i18n/heroes'
import { skyEvents } from '../i18n/progression'
import { trialChapterName, trialNumber } from './trialLabel'
import { schedules, wordsFor } from './eventCatalog'
import { landscape } from '../render/biomes'
import { heroArt } from '../render/portraits'
import { frameArt } from '../render/regalia'
import { icon } from '../render/icons'
import { bar, btn, fmt, lng, tr, txt } from './common'
import { esc, emblem } from './controls'
import { sageResults } from './fusion'
import './challenge.css'

export type Letter = { token: string; data: Challenge } | { error: LinkError['reason'] | 'invalidReplay' }
const avatar = (hero: number, frame: number) =>
  '<span class="duel-face">' + heroArt(hero, 96) + frameArt(frame, 96) + '</span>'
const seal = (c: Challenge) => c.trial !== undefined ? 'compass' : c.daily ? 'moon' : c.mutation ? 'prism' : 'pot'
const badge = (outcome: ReturnType<typeof verdict>) => emblem(
  { friendly: 'moon', pendingDuel: 'clock', drawDuel: 'reflect', wonDuel: 'award', lostDuel: 'leaf' }[outcome], 34)
const label = (c: Challenge) => c.trial !== undefined ? trialChapterName(c.trial) + ' · ' + trialNumber(c.trial) :
  c.daily ? tr('daily') + ' · ' + c.daily : tr('adventure')
export function letterView(letter: Letter, s: Save) {
  const header = bar(tr('duelLetter'), 'home')
  if ('error' in letter) return header + '<main class="duel-paper link-error">' +
    emblem(letter.error === 'shortLink' ? 'chain' : 'lock', 96) + '<h1>' + tr(letter.error) + '</h1><p>' + tr('askLink') +
    '</p></main><footer>' + btn('home', tr('home'), 'primary') + '</footer>'
  const c = letter.data
  const event = schedules.find(e => e.id === c.festival?.id)
  const previous = c.trial !== undefined ? s.modes.trial : s.run
  const replace = previous && previous.opponent !== letter.token && (!('phase' in previous) || !['won','lost'].includes(previous.phase))
  return header + '<main class="duel-paper"><div class="letter-land">' + landscape(c.seed % 8) +
    '</div><div class="letter-seal">' + emblem(seal(c), 46) + '</div>' + avatar(c.hero, c.frame) +
    '<h1>' + esc(c.name) + '</h1><p>' + txt(heroText[c.hero]) + '</p><strong class="letter-score">' + fmt(c.total) +
    '</strong><div class="letter-facts"><span>' + icon(seal(c)) + label(c) + '</span>' +
    (c.trial === undefined ? '<span>' + icon('fire') + c.heat + '</span>' : '') +
    (event ? '<span>' + icon('pot') + wordsFor(event).name[lng] + '</span>' : '') +
    (c.mutation ? '<span>' + icon('prism') + skyEvents[c.mutation][lng] + '</span>' : '') + '</div>' +
    (isExhibition(c) ? '<p class="duel-warning">' + icon('clock') + tr('oldRules') + ' · ' + tr('friendly') + '</p>' : '') +
    '</main><footer>' + (replace ? '<small>' + tr(c.trial === undefined ? 'duelReplace' : 'trialReplace') + '</small>' : '') +
    btn('acceptDuel', icon('play') + tr('acceptDuel'), 'primary') + '</footer>'
}
export function duelView(c: Challenge, r: Run, s: Save, trial: boolean) {
  const mine = trial ? { 0: r.score } : r.deal?.scores ?? {}
  const stages = [...new Set([...Object.keys(c.scores), ...Object.keys(mine)].map(Number))].sort((a,b) => a-b)
  const outcome = verdict(c, r.total)
  const side = (name: string, score: number, frame: number) =>
    '<div>' + avatar(c.hero, frame) + '<b>' + esc(name) + '</b><strong>' + fmt(score) + '</strong></div>'
  const bars = stages.map(i => {
    const a = mine[i], b = c.scores[i], max = Math.max(1, a ?? 0, b ?? 0)
    const lane = (v?: number) => '<div class="duel-lane"><i style="width:' + (100 * (v ?? 0) / max) + '%"></i><b>' + (v === undefined ? '—' : fmt(v)) + '</b></div>'
    return '<li><span>' + tr('stageNumber').replace('{n}', String(i + 1)) + '</span><div>' + lane(a) + lane(b) + '</div></li>'
  }).join('')
  return bar(tr('duelResult'), trial ? 'trials' : 'finish') + '<main class="duel-results scroll"><div class="duel-verdict">' +
    badge(outcome) + '<h1>' + tr(outcome) + '</h1></div><section class="duel-pair">' +
    side(tr('myScore'), r.total, s.profile.sky.frame) + icon('duel', 26) + side(c.name, c.total, c.frame) +
    '</section>' + sageResults(r) + '<h2>' + icon('stats', 17) + tr('roundDuel') + '</h2><ol class="duel-bars">' + bars +
    '</ol></main><footer>' + btn('challenge', icon('duel') + tr('rematch'), 'primary') +
    (trial ? btn('trialReset', icon('rotate') + tr('retryTrial')) : '') +
    (!trial && r.phase === 'won' ? btn('endless', icon('infinity') + tr('endless')) : '') +
    (!trial && r.phase === 'lost' && !r.boss && s.undo && r.items.includes('sand') ? btn('undo', icon('sand') + tr('undo')) : '') +
    btn(trial ? 'trials' : 'finish', tr(trial ? 'trialMap' : 'home'), 'textbtn') + '</footer>'
}
export function historyView(s: Save) {
  const rows = s.challenges.entries.map((e, i) => {
    const c = decodeChallenge(e.token), rival = e.sent && e.rival ? decodeChallenge(e.rival) : c
    const mine = e.sent ? c.total : e.mine, other = e.sent && !e.rival ? undefined : rival.total
    const outcome = verdict(rival, other === undefined ? undefined : mine)
    return '<button class="duel-row" data-act="historyLetter" data-n="' + i + '">' + avatar(rival.hero, rival.frame) +
      '<span><small>' + icon(e.sent ? 'share' : 'download', 14) + tr(e.sent ? 'sentDuel' : 'receivedDuel') + '</small><b>' +
      esc(e.sent && !e.rival ? tr('anyFriend') : rival.name) + '</b><small>' + (mine === undefined ? '—' : fmt(mine)) +
      ' / ' + (other === undefined ? '—' : fmt(other)) + '</small></span><span>' + badge(outcome) + tr(outcome) + '</span></button>'
  }).join('')
  return bar(tr('duelHistory'), 'home') + '<main class="duel-list scroll">' + (rows || '<div class="duel-empty">' +
    emblem('duel', 72) + '<p>' + tr('noDuels') + '</p></div>') + '</main>'
}
export function ghostHUD(root: HTMLElement, r: Run, c: Challenge, trial: boolean) {
  const score = c.scores[r.round]
  const host = root.querySelector(trial ? '.mode-vista > div' : '.score-dial')
  if (!host) return
  if (trial) {
    host.classList.add('trial-ghost')
    host.insertAdjacentHTML('beforeend', '<div class="track"><i></i></div>')
  }
  const bar = host.querySelector<HTMLElement>('.track')!
  const max = Math.max(1, score ?? 0, trial ? r.score : r.target)
  bar.classList.add('ghost-track')
  bar.dataset.scale = String(max)
  bar.querySelector('i')!.style.width = Math.min(100, 100 * r.score / max) + '%'
  if (score !== undefined) bar.insertAdjacentHTML('beforeend', '<b class="ghost-pin" style="left:' + (100 * score / max) + '%"></b>')
  const title = tr('rival') + ' · ' + c.name
  host.insertAdjacentHTML('beforeend', '<span class="ghost-caption" title="' + esc(title) + '" aria-label="' + esc(title) + '">' +
    icon('ghost', 15) + (score === undefined ? '—' : fmt(score)) +
    (isExhibition(c) ? ' · ' + tr('friendly') : '') + '</span>')
}
export function overtake(app: HTMLElement) {
  app.querySelector('.duel-pass')?.remove()
  const el = document.createElement('div')
  el.className = 'duel-pass'
  el.setAttribute('role', 'status')
  el.innerHTML = icon('ghost', 28) + tr('surpassed')
  app.append(el)
  setTimeout(() => el.remove(), 1350)
}
