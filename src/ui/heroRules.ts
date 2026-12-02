import { gardenerUnlock, sapperUnlock, type Save } from '../core/profile'
import { figure } from '../render/alchemists'
import { icon } from '../render/icons'
import { blastSvg, chargeSvg, growthSvg } from '../render/heroEffects'
import { heroText } from '../i18n/heroes'
import { fmt, set, tr, txt } from './common'
import { iconControl } from './controls'
import './heroLab.css'

const teal = '#508f80', copper = '#b7634a', amber = '#b8914b', violet = '#957aad'
const cell = (col: number, row: number, fill = teal) => {
  const x = 14 + col * 23, y = 14 + row * 23
  return `<rect x="${x}" y="${y}" width="21" height="21" rx="4" fill="${fill}" stroke="#ead4a791"/><path d="M${x + 4} ${y + 5}h13l-3 3h-7z" fill="#f8eac650"/>`
}
const symbol = (name: string, x: number, y: number, size = 22, color = '#ffe2ad') =>
  `<g transform="translate(${x} ${y})" color="${color}">${icon(name, size)}</g>`
const number = (value: string, x: number, y: number, color = '#fff1c9') =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="inherit" font-weight="800" font-size="16" text-anchor="middle">${value}</text>`
const row = (y: number, colors: readonly string[], count = 5) =>
  Array.from({ length: count }, (_, i) => cell(i, y, colors[i % colors.length])).join('')
const board = '<rect x="1" y="1" width="142" height="142" rx="12" fill="#152531" stroke="#a88761" stroke-width="2"/>' +
  Array.from({ length: 25 }, (_, i) => `<rect x="${14 + i % 5 * 23}" y="${14 + Math.floor(i / 5) * 23}" width="21" height="21" rx="4" fill="#203340" stroke="#40545a"/>`).join('')
const demoFrames: ((f: number) => string)[] = [
  f => row(3, [teal, amber, violet], 4) + (f < 3 ? cell(4, 3, '#707681') : '') +
    symbol('hammer', 77 + f * 4, 32 + Math.min(f, 2) * 12, 32) + (f >= 3 ? blastSvg(114, 93, .72) : ''),
  f => symbol('fire', 55, 18, 32, '#ffaf82') + row(3, [copper], Math.min(5, f + 2)) +
    (f >= 3 ? number('×', 119, 123) + symbol('spark', 18, 96, 27) : ''),
  f => Array.from({ length: Math.min(5, f + 2) }, (_, i) => symbol('coin', 17 + 21 * i, 57 - 6 * (i % 2), 25)).join('') +
    row(4, [amber], 4) + number('+5', 113, 37),
  f => (f % 2 ? cell(2, 2, violet) + cell(2, 3, violet) + cell(3, 3, violet) :
    cell(1, 3, violet) + cell(2, 3, violet) + cell(2, 2, violet)) +
    symbol('rotate', 63, 34, 28) + number('+25%', 73, 121),
  f => symbol('dice', 54, 20, 35) + symbol(['gem', 'spark', 'fire', 'leaf', 'gem'][f], 21 + f * 19, 73, 30) +
    row(4, [violet], 1) + symbol('clock', 100, 100, 21),
  f => cell(0, 3) + cell(2, 3) + cell(2, 3 + f % 2) + cell(4, 1) + cell(4, 2) + cell(4, 3) +
    symbol('sand', 38, 27) + number('+5', 86, 43),
  f => row(3, [copper, violet, amber], 3) +
    ['wand', 'spark', 'leaf'].map((mark, i) => symbol(mark, 16 + 23 * i, 85 - 2 * ((f + i) % 3), 18)).join('') +
    symbol('sand', 76, 25) + number('−3', 111, 42),
  f => row(2, f < 2 ? [teal] : [teal, copper], Math.min(5, f + 2)) + symbol('sand', 30, 100) +
    number(f < 2 ? '−2' : '−1', 62, 116, f < 2 ? '#ffb998' : '#bfecc4') +
    (f < 2 ? '' : symbol('mult', 75, 100) + number('+3', 111, 116)),
  f => row(3, [teal], f === 4 ? 5 : 3) + growthSvg(Math.max(1, Math.min(f, 3)), 48, f < 3 ? 88 : 94, .86) +
    (f >= 3 ? growthSvg(3, 25, 94, .85) + growthSvg(3, 71, 94, .85) : '') +
    (f === 4 ? '<rect x="14" y="83" width="113" height="22" rx="4" fill="#ffe29b33" stroke="#ffe29b"/>' +
      growthSvg(3, 56, 48, .85) + number('+3', 84, 53) : ''),
  f => Array.from({ length: Math.min(f + 1, 4) }, (_, i) =>
    `<rect x="${26 + i * 24}" y="17" width="20" height="8" rx="3" fill="#ffb667"/>`).join('') +
    (f === 4 ? '<rect x="36" y="36" width="69" height="69" rx="3" fill="#ff394746" stroke="#ff706c" stroke-width="2.4"/>' +
      blastSvg(71, 70, 2.15) : [1, 2, 3].map(y => cell(1, y, copper) + cell(3, y, copper)).join('') +
      (f === 3 ? `<g transform="translate(57 57)">${chargeSvg(28)}</g>` : '')),
]
export function heroRule(id: number) {
  return `<svg class="hero-rule" viewBox="0 0 144 144" aria-hidden="true" data-hero-demo="${id}">${board}` +
    Array.from({ length: 5 }, (_, f) => `<g class="rule-frame" style="--frame:${f}">${demoFrames[id](f)}</g>`).join('') +
    '</svg>'
}

export function lockedProgress(s: Save, id: number) {
  const a = s.profile.stats
  const values = [0, 0, a.gold, Math.max(0, a.level - 1), a.best, a.wins, s.run?.eliteWins ?? 0,
    s.run?.eventsDone ?? 0, a.placed, a.lines]
  const goals = [1, 1, 30, 4, 10000, 1, 2, 3, gardenerUnlock, sapperUnlock]
  const marks = ['', '', 'coin', 'compass', 'flask', 'award', 'elite', 'omen', 'cell', 'lines']
  const value = Math.min(values[id], goals[id])
  return `<span class="locked-progress" role="progressbar" aria-label="${set('unlock', id)}"
    aria-valuemin="0" aria-valuemax="${goals[id]}" aria-valuenow="${value}"><span class="progress-seal">
    <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
      <circle cx="23" cy="23" r="20" fill="#152531" stroke="#775b56" stroke-width="3"/>
      <circle cx="23" cy="23" r="20" fill="none" stroke="#e6b869" stroke-width="3"
        transform="rotate(-90 23 23)" pathLength="100" stroke-dasharray="${(100 * value / goals[id]).toFixed(2)} 100"/>
    </svg>${icon('lock', 20)}</span><span>${icon(marks[id], 16)}<b id="hero-unlock-count">${fmt(value)}/${fmt(goals[id])}</b></span></span>`
}

export function heroReveal(id: number) {
  return `<section class="hero-reveal" role="dialog" aria-modal="true" aria-labelledby="revealed-hero">
    <div class="reveal-rays" aria-hidden="true"></div>
    <header><span>${tr('heroUnlocked')}</span><h1 id="revealed-hero">${txt(heroText[id])}</h1></header>
    <div class="reveal-portrait">${figure(id, 256, 'victory', true)}</div>
    <div class="reveal-rule">${heroRule(id)}</div>
    <footer>${iconControl('revealLater', 'clock', tr('revealLater'), 'btn')}${iconControl('revealTry', 'play', tr('revealTry'), 'primary')}</footer>
  </section>`
}
