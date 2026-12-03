import { markerFor } from './eventCatalog'
import { frameArt } from '../render/skyArt'
import { liveBadge } from './skyBadges'
import { chargeBadge, fuseMeter } from './heroBattle'
import { potionSlots, fuseLength, alchemists, enchants, potions, type Run, type Tile, type Offer } from '../core/model'
import { anyMove, handScore, level, visible } from '../core/game'
import { form } from '../core/shapes'
import { heroArt, relicArt, vista } from '../render/portraits'
import { specimen } from '../render/specimens'
import { control, labelled, rim } from './illustrations'
import { glyphs, palette } from '../render/art'
import { portrait, restingMood, horizon, chainLabel, instrumentFormula } from './battle'
import { waymark } from '../render/atlas'
import { relicElement, setCounts } from '../core/relics'
import { slots } from '../core/shop'
import { relicAtSeat } from '../core/relicSeats'
import { fusionLinks } from './fusion'
import { masteryLevel, masteryThresholds, type Save } from '../core/profile'
import { enchantText, heroText, potionText, relicText } from '../i18n/catalog'
import { icon, tileSvg } from '../render/art'
import { tr, set, fmt, txt, ib, btn } from './common'
export * from './common'
export const floor = (r: Run) => tr('floor').replace('{n}', String(level(r)))
export const lead = (key: string, title: string, sub = '') =>
  '<div class="lead"><div class="seal">' +
  icon(key, 34) +
  '</div><h1>' +
  title +
  '</h1>' +
  (sub ? '<p>' + sub + '</p>' : '') +
  '</div>'
export const badge = (key: string, id = 0) =>
  '<span class="badge tint' + (id % 4) + '">' + (key.startsWith('relic-') ? relicArt(Number(key.slice(6)), 23) : icon(key, 23)) + '</span>'
export function masteryCard(s: Save, hero: number, interactive = false) {
  const xp = s.profile.mastery[hero],
    lv = masteryLevel(xp),
    next = masteryThresholds[lv]
  const seal = s.profile.seals[hero] || lv
  const progress = next ? (xp - masteryThresholds[lv - 1]) / (next - masteryThresholds[lv - 1]) : 1
  return (
    '<section class="master-card">' +
    (interactive ? vista(heroArt(hero, 104), '#b4cbb6', 'atelier') : '') +
    '<div class="master-line">' +
    waymark(seal, hero, 45) +
    '<b>' +
    txt(heroText[hero]) +
    '<small>' +
    tr('mastery') +
    ' · Lv. ' +
    lv +
    '</small></b><small>' +
    fmt(xp) +
    (next ? ' / ' + next : '') +
    ' ' +
    tr('xp') +
    '</small></div><div class="track"><i style="width:' +
    100 * progress +
    '%"></i></div>' +
    (interactive
      ? btn('heroInfo', icon('book', 15) + ' ' + tr('details'), 'pill master-info', hero) +
        '<div class="seal-choices">' +
        Array.from(
          { length: lv },
          (_, i) =>
            '<button data-act="wearSeal" data-n="' +
            (i + 1) +
            '" aria-label="' +
            tr('selectSeal') +
            ' ' +
            (i + 1) +
            '" aria-pressed="' +
            (i + 1 === seal) +
            '" class="' +
            (i + 1 === seal ? 'chosen' : '') +
            '">' +
            waymark(i + 1, hero, 30) +
            '</button>',
        ).join('') +
        '</div>'
      : '') +
    '</section>'
  )
}
export function formula(chips: number, mult: number, score = handScore(chips, mult)) {
  if (score !== handScore(chips, mult)) return tr('legacyPoints').replace('{n}', fmt(score))
  const round = (chips * Math.round(mult * 1e6)) % 1e6 !== 0
  return (round ? '⌊' : '') + fmt(chips) + ' × ' + fmt(mult) + (round ? '⌋' : '') + ' = +' + fmt(score)
}
export const nearGoal = (r: Run, score = r.score) =>
  r.steps <= 3 && score < r.target && r.target - score < r.target * 0.2
export function game(s: Save, r: Run, step: number, targeting: string, lessonCount = 3) {
  const hero = alchemists.indexOf(r.hero)
  const tutorial = step >= 0
  const remaining = r.target - r.score
  const closeToGoal = nearGoal(r)
  const p = s.profile,
    progress = Math.min(100, (100 * r.score) / r.target),
    isBlocked = !anyMove(r)
  const relicButtons = Array.from({ length: slots(r) }, (_, seat) => {
    const i = relicAtSeat(r, seat)
    const it = r.relics[i]
    const element = it ? relicElement(it.id) : -1
    return (
      '<button class="slot ' +
      (it ? 'filled' + rim(it.id) : '') +
      '" data-act="relic" data-n="' +
      (i < 0 ? r.relics.length : i) +
      '" ' +
      (it
        ? 'data-relic="' +
          it.id +
          '" ' +
          (element >= 0 ? 'data-element style="--element-color:' + palette[element][0] + '"' : '')
        : '') +
      ' aria-label="' +
      (it ? txt(relicText[it.id]) : tr('emptySlot')) +
      '">' +
      (it ? relicArt(it.id, 34) : icon('gem', 21)) +
      '</button>'
    )
  }).join('')
  const potButtons = Array.from({ length: potionSlots(r) }, (_, i) => {
    const it = r.items[i]
    return it
      ? control(
          'potion',
          specimen('potion', potions.indexOf(it), 32),
          txt(potionText[potions.indexOf(it)]),
          'slot filled' + (!s.profile.tips.includes('potion') && i === 0 ? ' discover-potion' : ''),
          i,
        )
      : '<button class="slot" data-act="potion" data-n="' +
          i +
          '" aria-label="' +
          tr('emptySlot') +
          '">' +
          icon('flask', 21) +
          '</button>'
  }).join('')
  const lessonTitle = (['step1', 'step2', 'step3'] as const)[step]
  const lessonGuide = (['lesson1', 'guide2', 'guide3'] as const)[step]
  const resonance = r.relics.length
    ? control(
        'setInfo',
        setCounts(r)
          .map((n, e) => (n ? '<span>' + glyphs[e] + Math.min(n, 3) + '/3</span>' : ''))
          .join('') || icon('gem', 15),
        tr('resonance'),
        'set-track',
      )
    : ''
  const inventory =
    '<div class="inventory"><div class="slots" role="group" aria-label="' +
    tr('relic') +
    '">' +
    relicButtons +
    (tutorial ? '' : fusionLinks(r)) +
    '</div><div class="slots potions" role="group" aria-label="' +
    tr('item') +
    '">' +
    potButtons +
    '</div></div>'
  const shapes = r.tray.map((t, i) => (t && visible(r, i) ? form(t, r.boss === 'mirror') : null))
  const trayStyle =
    '--tray-rows:' +
    Math.max(1, ...shapes.map((s) => s?.h ?? 1)) +
    ';grid-template-columns:' +
    shapes.map((s) => 'minmax(0,' + Math.max(3, s?.w ?? 1) + 'fr)').join(' ')
  return (
    (tutorial
      ? '<header class="gamebar">' +
        ib('skip', 'back', tr('skip')) +
        '<b>' +
        tr('tutorial') +
        ' ' +
        (step + 1) +
        ' / ' + lessonCount + '</b><i></i></header>'
      : horizon(r, resonance, liveBadge(r))) +
    (tutorial
      ? '<div class="tutnote">' +
        badge('hand', step) +
        '<div><b>' +
        tr(lessonTitle) +
        '</b><p>' +
        tr(lessonGuide) +
        '</p></div></div>'
      : '') +
    '<section class="hud' +
    (closeToGoal ? ' near' : '') +
    '"><div class="pilot-setting"><div id="pilot">' +
    portrait(r, restingMood(r)) + '</div>' + (p.sky.frame ? '<span class="portrait-rim">'+frameArt(p.sky.frame,58)+'</span>' : '') +
    (tutorial ? '' : waymark(p.seals[hero] || masteryLevel(p.mastery[hero]), hero, 17)) +
    '</div><div class="score-dial"><div class="scorerow">' +
    labelled(icon('target', 19), tr('score') + ' / ' + tr('objective'), 'aim-mark') +
    '<strong id="score">' +
    fmt(r.score) +
    '</strong>' +
    (tutorial ? '' : '<small>/ ' + fmt(r.target) + '</small>') +
    '</div>' +
    (tutorial ? '' : '<div class="track"><i style="width:' + progress + '%"></i></div>') +
    '<span id="score-caption">' +
    (closeToGoal ? tr('near').replace('{n}', fmt(remaining)) : '') +
    '</span></div><div class="hstats"><span id="steps" role="group" aria-label="' +
    tr('moves') +
    '">' +
    icon('sand', 18) +
    '<b>' +
    r.steps +
    '</b>' +
    '</span><div id="chain">' +
    chainLabel(r) +
    '</div></div></section>' +
    (tutorial ? '' : inventory + fuseMeter(r)) +
    '<div class="boardspace"><div class="boardframe"><canvas id="board" aria-label="' +
    tr('board') +
    '"></canvas><div id="estimate"></div><div id="spectacle" aria-live="polite"></div></div></div>' +
    '<div id="equation" aria-live="polite" aria-label="' +
    tr('ledger') +
    '">' +
    '<span class="ledger-mark">' +
    labelled(icon('journal', 16), tr('ledger')) +
    '<small id="proc"></small></span>' +
    '<b id="math" title="' +
    tr('rounded') +
    '">' +
    instrumentFormula(r.last?.chips, r.last?.mult, r.last?.score) +
    '</b></div><div class="gamebottom"><div class="sectionhead compact"><h2>' +
    labelled(icon('grid', 14), tr('tray')) +
    '</h2><small id="hint">' +
    targeting +
    '</small></div><div class="tray" role="group" aria-label="' +
    tr('tray') +
    '" style="' +
    trayStyle +
    '">' +
    r.tray
      .map(
        (t, i) =>
          '<button class="piece ' +
          (t ? (visible(r, i) ? '' : 'veiled') : 'empty') +
          '" aria-pressed="false" data-tile="' +
          i +
          '" aria-label="' +
          tr('piece') +
          ' ' +
          (i + 1) +
          (t && visible(r, i) && r.hero === 'sapper' && r.fuse === fuseLength ? ' · ' + tr('fuseReady') : '') +
          '" ' +
          (!t || !visible(r, i) ? 'disabled' : '') +
          '>' +
          (t ? (visible(r, i) ? tileSvg(t, r.boss === 'mirror', p.settings.marks, p.sky.material, markerFor(r.festival?.id)) : icon('cloud', 36)) : '') +
          (t && visible(r, i) && r.hero === 'sapper' ? '<span class="charge-badge">' + chargeBadge + '</span>' : '') +
          '</button>',
      )
      .join('') +
    '</div>' +
    (tutorial ? btn('lessonNext', tr('lessonSkip'), 'textbtn') : '') +
    (!tutorial && isBlocked ? btn('blocked', tr('blocked'), 'textbtn blocked') : '') +
    '</div>'
  )
}
export const offerName = (o: Offer) =>
  o.kind === 'relic'
    ? txt(relicText[o.id])
    : o.kind === 'potion'
      ? txt(potionText[o.id])
      : o.kind === 'enchant'
        ? tr('enchant') + ' · ' + txt(enchantText[o.id])
        : tr(o.kind)
export const offerDesc = (o: Offer) =>
  o.kind === 'relic'
    ? txt(relicText[o.id], true)
    : o.kind === 'potion'
      ? txt(potionText[o.id], true)
      : o.kind === 'enchant'
        ? txt(enchantText[o.id], true)
        : tr(o.kind === 'add' ? 'addInfo' : 'removeInfo')
export function pouch(r: Run, action = '', marks = true, exclude = -1, material = 0) {
  return (
    '<div class="pouch">' +
    r.deck
      .map((p) =>
        control(
          action || 'pouchInfo',
          tileSvg({ ...p, spin: 0 }, false, marks, material) +
            (p.enchant ? icon('spark', 13) : ''),
          set('elements', p.element) + (p.enchant ? ' · ' + txt(enchantText[enchants.indexOf(p.enchant)]) : ''),
          'pouchpiece label-on-hold',
          p.id,
          p.id === exclude || (action === 'etchTarget' && p.enchant === r.route.enchant),
        ),
      )
      .join('') +
    '</div>'
  )
}
export const tileDescription = (t: Tile) =>
  set('elements', t.element) +
  ' · ' +
  (t.enchant ? txt(enchantText[enchants.indexOf(t.enchant)], true) : tr('position'))
