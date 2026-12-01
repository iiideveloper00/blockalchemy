import type { Run } from '../core/model'
import { dayKey } from '../core/model'
import { hintCost, trialProgress, trialStars, type Modes, type Trial } from '../core/modes'
import type { Save } from '../core/profile'
import { goalCards } from './loop'
import { chapters, goalNames } from '../i18n/modes'
import { bossText, enchantText, relicText } from '../i18n/catalog'
import { landscape } from '../render/biomes'
import { icon, tileSvg } from '../render/art'
import { keeperArt, relicArt } from '../render/portraits'
import { bosses, enchants } from '../core/model'
import { specimen } from '../render/specimens'
import { bar, btn, fmt, ib, lng, set, tr, txt } from './views'
import { control, stars } from './illustrations'

const chapterIcons = ['crossing', 'prism', 'wand', 'rock', 'elite', 'flask', 'drop', 'grid', 'chain']
const chapterColors = [
  '#8dd0bf',
  '#9ecedf',
  '#beca97',
  '#e2bf8c',
  '#c6b2e4',
  '#e8cc92',
  '#91dbc9',
  '#aacce4',
  '#ecacb9',
]
const goalIcons = {
  lines: 'drop',
  duet: 'chain',
  empty: 'grid',
  burst: 'crossing',
  score: 'target',
  pure: 'prism',
  stone: 'rock',
}
export function modeMiniature(mode: 'adventure' | 'trials' | 'zen') {
  const ink = '#e1c596'
  const art =
    mode === 'adventure'
      ? '<path fill="#58746a" d="m1 42 18-25 10 12 9-21 22 34Z"/><path d="m12 28 7-11 6 8m5-1 8-16 6 12"/><path d="M12 45q32-8 16-15t10-7" stroke-dasharray="2 3"/><path d="M39 16V3l14 3-14 5" fill="#c48c64"/>'
      : mode === 'trials'
        ? '<circle cx="30" cy="25" r="20" stroke-dasharray="1 4"/><path d="m7 37 13-19 13 9L46 8l9 14" stroke-dasharray="3 2"/>' +
          [
            [7, 37],
            [20, 18],
            [33, 27],
            [46, 8],
            [55, 22],
          ]
            .map(([x, y]) => `<path d="m${x} ${y - 4} 4 4-4 4-4-4Z" fill="#a8dcca"/>`)
            .join('')
        : '<path d="M34 5a13 13 0 1 0 13 17Q30 24 34 5Z" fill="#eccfa6"/><path d="M1 34q8-8 16-2t17-2 24-1M2 40q9-5 21-1t23-2m-37 8 8-1m15-8 9-1m8-26 1-3 1 3 3 1-3 1-1 3-1-3-3-1Z"/>'
  return `<svg aria-hidden="true" viewBox="0 0 62 48" width="56" height="46" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round">${art}</svg>`
}
const points = [
  [15, 84],
  [38, 76],
  [64, 84],
  [84, 67],
  [61, 58],
  [33, 56],
  [15, 38],
  [39, 28],
  [65, 38],
  [83, 18],
]
export function trialAtlas(chapter: number, m: Modes) {
  const color = chapterColors[chapter]
  const path = points.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  const nodes = points
    .map(([x, y], i) => {
      const id = chapter * 10 + i,
        rating = m.stars[id]
      const label =
        chapters[chapter][lng] + ' ' + (i + 1) + ' · ' + tr('starCount').replace('{n}', String(rating))
      return `<button class="trial-node ${rating ? 'lit' : ''}" data-act="openTrial" data-n="${id}" aria-label="${label}" style="left:${x}%;top:${y}%"><span>${icon(i === 9 ? 'citadel' : chapterIcons[chapter], 22)}<b>${i + 1}</b></span>${stars(rating, 3, 10)}</button>`
    })
    .join('')
  const grid = Array.from({ length: 36 }, (_, i) => {
    const x = (i * 37 + 11) % 100,
      y = (i * 17 + 3) % 100
    return `<circle cx="${x}" cy="${y}" r="${i % 5 === 0 ? '.44' : '.18'}" fill="#e9d7a6"/>`
  }).join('')
  return (
    bar(tr('trialMap'), 'home', control('trialGuide', icon('book'), tr('details'), 'iconbtn')) +
    `<div class="chapter-banner">${landscape(chapter % 8)}<h1>${chapters[chapter][lng]}</h1></div>
    <div class="star-atlas" style="--route-ink:${color}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    ${grid}<g fill="none" stroke="${color}"><ellipse cx="50" cy="54" rx="43" ry="40" opacity=".19" stroke-width=".2"/><ellipse cx="50" cy="54" rx="47" ry="44" opacity=".13" stroke-width=".2"/>
    <path d="${path}" stroke-width="1.2" opacity=".15"/><path d="${path}" stroke-dasharray="1.1 1.1" stroke-width=".45"/></g></svg>${nodes}</div>
    <div class="chapter-turn">${ib('chapterPrev', 'back', tr('prevCard'))}<span>${icon('journal', 18)} ${chapter + 1} / ${chapters.length}</span><b>${icon('star', 16)} ${m.stars.slice(chapter * 10, chapter * 10 + 10).reduce((a, b) => a + b, 0)} / 30</b>${ib('chapterNext', 'next', tr('nextCard'))}</div>`
  )
}
export function trialRules(t: Trial) {
  const target = goalNames[t.goal][lng] + (t.goal === 'empty' ? '' : ' × ' + fmt(t.amount))
  return (
    '<p><b>' +
    target +
    '</b></p><p>' +
    tr('trialHelp') +
    (t.gravity ? ' ' + tr('gravityHelp') : '') +
    '</p>' +
    (t.boss
      ? '<p>' +
        keeperArt(bosses.indexOf(t.boss), 36) +
        ' ' +
        txt(bossText[bosses.indexOf(t.boss)], true) +
        (t.boss === 'picky' ? ' · ' + set('elements', t.pieces[0].element) : '') +
        '</p>'
      : '') +
    t.relics.map((id) => '<p>' + relicArt(id, 30) + ' ' + txt(relicText[id], true) + '</p>').join('') +
    [...new Set(t.pieces.flatMap((p) => (p.enchant ? [enchants.indexOf(p.enchant)] : [])))]
      .map(
        (id) =>
          '<p>' +
          specimen('enchant', id, 30) +
          ' ' +
          txt(enchantText[id]) +
          ' · ' +
          txt(enchantText[id], true) +
          '</p>',
      )
      .join('') +
    t.thresholds
      .map(
        (n, i) =>
          '<div class="row">' + stars(3 - i, 3, 18) + '<b>' + icon('sand', 16) + ' ≤ ' + n + '</b></div>',
      )
      .join('')
  )
}
export function modeBoard(r: Run, t: Trial | null, s: Save) {
  const m = s.modes,
    marks = s.profile.settings.marks
  const chapter = t ? Math.floor(t.id / 10) : 5
  const metric = (key: string, label: string, n: string) =>
    `<span title="${label}" aria-label="${label} ${n}">${icon(key, 19)}<b>${n}</b></span>`
  const objective =
    t?.goal === 'duet'
      ? metric('prism', goalNames.pure[lng], r.pure ? '✓' : '0 / 1') +
        metric('rock', goalNames.stone[lng], String(r.board.filter((g) => g?.element === 4).length) + ' → 0')
      : t
        ? metric(
            goalIcons[t.goal],
            goalNames[t.goal][lng],
            t.goal === 'empty'
              ? r.board.filter(Boolean).length + ' → 0'
              : fmt(trialProgress(t, r)) + ' / ' + fmt(t.amount),
          )
        : ''
  const metrics = t
    ? objective + metric('sand', tr('moves'), String(t.thresholds[2] - r.turn))
    : metric('fire', tr('peakCombo'), fmt(r.maxCombo)) + metric('lines', tr('lineTotal'), fmt(r.lines))
  const title = t ? chapters[chapter][lng] + ' · ' + ((t.id % 10) + 1) : tr('zen')
  const name = t ? goalNames[t.goal][lng] : ''
  const banner = `<div class="mode-vista">${landscape(t ? chapter % 8 : 5)}<div><h2>${name}</h2><div class="mode-metrics">${metrics}</div></div></div>`
  if (t && r.phase !== 'play') {
    const rating = trialStars(t, r)
    return (
      bar(title, 'trials') +
      `<section class="trial-verdict"><div class="award-scene">${landscape(chapter % 8)}
      <div class="award-face">${modeMiniature('trials')}</div></div>${stars(rating, 3, 44)}<h1>${tr(rating ? 'trialSeal' : 'trialMiss')}</h1>
      <div class="mode-metrics">${metric('sand', tr('moves'), String(r.turn))}${metric(goalIcons[t.goal], name, fmt(t.goal === 'empty' ? r.board.filter(Boolean).length : trialProgress(t, r)))}</div>
      ${goalCards(s, s.profile.preferredHero ?? 0, chapter)}</section>
      <footer>${rating && t.id < chapters.length * 10 - 1 ? btn('openTrial', tr('nextTrial') + icon('next'), 'primary', t.id + 1) : ''}
      ${btn('trialReset', icon('rotate') + tr('retryTrial'), 'btn')}${btn('trials', icon('compass') + tr('trialMap'), 'textbtn')}</footer>`
    )
  }
  const tiles = r.tray
    .map(
      (tile, i) =>
        `<button class="piece ${tile ? '' : 'empty'}" data-tile="${i}" aria-pressed="false" aria-label="${tr('piece')} ${i + 1}" ${tile ? '' : 'disabled'}>${tile ? tileSvg(tile, r.boss === 'mirror', marks, s.profile.sky.material) : ''}</button>`,
    )
    .join('')
  const cost = hintCost(m, dayKey(), s.profile.sky.tickets)
  const counter =
    m.trial?.hint !== undefined
      ? icon('check', 14)
      : cost
        ? icon('gemdust', 14) + '1'
        : '<small>' + (3 - (m.hints.day === dayKey() ? m.hints.used : 0) + s.profile.sky.tickets) + '</small>'
  const hint = t
    ? control(
        'trialHint',
        icon('wand') + counter,
        tr('trialHint') + (m.trial?.hint === undefined && cost ? ' · ' + tr('sand') + ' × 1' : ''),
        'hint-key',
      )
    : ''
  const sequence = t
    ? `<div class="trial-queue" aria-label="${tr('sequence')}">${icon('next', 15)}${t.pieces
        .slice(r.turn + 1)
        .map((tile, i) => tileSvg({ ...tile, id: i }, r.boss === 'mirror', marks, s.profile.sky.material))
        .join('')}</div>`
    : ''
  const materia = t
    ? t.relics.map((id) => relicArt(id, 25)).join('') +
      (t.boss ? keeperArt(bosses.indexOf(t.boss), 30) : '') +
      (r.tray[0]?.enchant ? specimen('enchant', enchants.indexOf(r.tray[0].enchant), 28) : '')
    : ''
  return (
    bar(title, t ? 'trials' : 'home', ib('modeInfo', 'book', tr('details'))) +
    banner +
    '<div class="boardspace"><div class="boardframe"><canvas id="board" aria-label="' +
    tr('board') +
    '"></canvas><div id="estimate"></div></div></div>' +
    `<div class="mode-rack"><small id="hint" aria-live="polite"></small><div class="tray ${t ? 'fixed-sequence' : ''}">${tiles}${sequence}</div></div>
    <div class="mode-tools">${t ? ib('trialReset', 'rotate', tr('retryTrial')) : control('zenSummary', icon('moon') + tr('zenFinish'), tr('zenFinish'), 'pill')}${materia ? control('modeInfo', materia, tr('details'), 'materia') : ''}${hint}</div>`
  )
}
