import { frameArt } from '../render/skyArt'
import { liveBadge } from './progression'
import { alchemists, enchants, potions, type Run, type Tile, type Offer } from '../core/model'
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
import { masteryLevel, masteryThresholds, type Save } from '../core/profile'
import { enchantText, heroText, potionText, relicText, type Entry } from '../i18n/catalog'
import { strings, sets, statKeys, type Key } from '../i18n/ui'
import { icon, tileSvg } from '../render/art'
export type Screen =
  | 'road'
  | 'trials' | 'trial' | 'zen'
  | 'clear'
  | 'home'
  | 'tutorial'
  | 'departure'
  | 'route'
  | 'event'
  | 'reward'
  | 'camp'
  | 'choose'
  | 'intro'
  | 'play'
  | 'shop'
  | 'end'
  | 'tasks'
  | 'awards'
  | 'codex'
  | 'looks'
  | 'stats'
  | 'settings'
  | 'bag'
export let lng: 0 | 1 = 0
export const language = (lang: 'zh' | 'en') => {
  lng = lang === 'en' ? 1 : 0
}
export const tr = (k: Key) => strings[k][lng] as string
export const txt = (e: Entry, desc = false) => e[lng + (desc ? 2 : 0)]
export const set = (k: keyof typeof sets, i: number) => sets[k][i]?.[lng] ?? ''
const numberFormats = ['zh-TW', 'en-US'].map(
  (locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }),
)
export const fmt = (n: number) => numberFormats[lng].format(n)
export const floor = (r: Run) => tr('floor').replace('{n}', String(level(r)))
export function btn(action: string, label: string, cls = 'btn', n?: number, disabled = false) {
  return (
    '<button type="button" class="' +
    cls +
    '" data-act="' +
    action +
    '" ' +
    (n === undefined ? '' : 'data-n="' + n + '" ') +
    (disabled ? 'disabled' : '') +
    '>' +
    label +
    '</button>'
  )
}
export function ib(action: string, key: string, label: string, n?: number) {
  return (
    '<button class="iconbtn" data-act="' +
    action +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '" ' +
    (n === undefined ? '' : 'data-n="' + n + '"') +
    '>' +
    icon(key) +
    '</button>'
  )
}
export const lead = (key: string, title: string, sub = '') =>
  '<div class="lead"><div class="seal">' +
  icon(key, 34) +
  '</div><h1>' +
  title +
  '</h1>' +
  (sub ? '<p>' + sub + '</p>' : '') +
  '</div>'
export const row = (a: string, b: string) =>
  '<div class="row"><span>' + a + '</span><strong>' + b + '</strong></div>'
export const tag = (key: string, str: string) => '<span class="tag">' + icon(key, 15) + str + '</span>'
export const bar = (title: string, back = 'back', right = '') =>
  '<header class="bar">' +
  ib(back, 'back', tr('back')) +
  '<strong>' +
  title +
  '</strong>' +
  (right || '<i></i>') +
  '</header>'
export const badge = (key: string, id = 0) =>
  '<span class="badge tint' + (id % 4) + '">' + icon(key, 23) + '</span>'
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
export function game(s: Save, r: Run, step: number, targeting: string) {
  const hero = alchemists.indexOf(r.hero)
  const tutorial = step >= 0
  const remaining = r.target - r.score
  const closeToGoal = nearGoal(r)
  const p = s.profile,
    progress = Math.min(100, (100 * r.score) / r.target),
    isBlocked = !anyMove(r)
  const relicButtons = Array.from({ length: slots(r) }, (_, i) => {
    const it = r.relics[i]
    const element = it ? relicElement(it.id) : -1
    return (
      '<button class="slot ' +
      (it ? 'filled' + rim(it.id) : '') +
      '" data-act="relic" data-n="' +
      i +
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
  const potButtons = Array.from({ length: 2 }, (_, i) => {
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
        ' / 3</b><i></i></header>'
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
    (tutorial ? '' : inventory) +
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
          '" ' +
          (!t || !visible(r, i) ? 'disabled' : '') +
          '>' +
          (t ? (visible(r, i) ? tileSvg(t, r.boss === 'mirror', p.settings.marks, p.sky.material) : icon('cloud', 36)) : '') +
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
export function settings(s: Save, backup = false) {
  const st = s.profile.settings
  const range = (k: 'music' | 'sound') =>
    '<label class="range"><span>' +
    tr(k) +
    '</span><input aria-label="' +
    tr(k) +
    '" type="range" min="0" max="100" value="' +
    Math.round(st[k] * 100) +
    '" data-range="' +
    k +
    '"></label>'
  return (
    bar(tr('settings')) +
    '<div class="scroll"><div class="panel">' +
    row(tr('lang'), btn('lang', tr('languageName'), 'pill')) +
    row(tr('speed'), btn('speed', st.speed + '×', 'pill')) +
    row(tr('haptic'), btn('haptic', tr(st.vibration ? 'on' : 'off'), 'pill')) +
    row(tr('reducedMotion'), btn('reducedMotion', tr(st.reducedMotion ? 'on' : 'off'), 'pill')) +
    row(tr('marks'), btn('marks', tr(st.marks ? 'on' : 'off'), 'pill')) +
    range('music') +
    range('sound') +
    '</div>' +
    btn('learn', icon('book') + tr('learn'), 'btn') +
    (backup ? btn('backup',icon('rotate') + tr('backup'),'btn') : '') +
    '</div>'
  )
}
export function stats(s: Save) {
  const p = s.profile
  return (
    bar(tr('stats')) +
    '<div class="scroll"><div class="panel">' +
    statKeys.map((k, i) => row(set('stats', i), fmt(p.stats[k]))).join('') +
    row(tr('endDepth'), fmt(p.endless.floor)) +
    row(tr('endPoints'), fmt(p.endless.score)) +
    '</div></div>'
  )
}
export function pouch(r: Run, action = '', marks = true, exclude = -1, material = 0) {
  return (
    '<div class="pouch">' +
    r.deck
      .map((p) =>
        btn(
          action || 'pouchInfo',
          tileSvg({ ...p, spin: 0 }, false, marks, material) +
            '<small>' +
            set('elements', p.element) +
            (p.enchant ? ' · ' + txt(enchantText[enchants.indexOf(p.enchant)]) : '') +
            '</small>',
          'pouchpiece',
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
