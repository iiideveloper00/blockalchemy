import { alchemists, bosses, enchants, potions, type Run, type Tile, type Offer } from '../core/model'
import { anyMove, handScore, level, movesUntilBreak, visible } from '../core/game'
import { form } from '../core/shapes'
import { heroArt, keeperArt, relicArt, vista } from '../render/portraits'
import { glyphs, palette } from '../render/art'
import { waymark } from '../render/atlas'
import { collectionTitles } from '../i18n/atlas'
import { stageName } from './atlas'
import { nodeKind } from '../core/route'
import { relics, relicElement, setCounts } from '../core/relics'
import { rollCost, slots } from '../core/shop'
import {
  codexTotals,
  endlessFloor,
  endlessScore,
  masteryLevel,
  masteryThresholds,
  achievementRules,
  loginRewards,
  missionGoals,
  type Save,
} from '../core/profile'
import { bossText, enchantText, heroText, potionText, relicText, type Entry } from '../i18n/catalog'
import { strings, sets, statKeys, type Key } from '../i18n/ui'
import { handThumbnail, icon, labArt, relicIcon, tileSvg } from '../render/art'
export type Screen =
  | 'home'
  | 'tutorial'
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
const num = (n: number) => String(n).padStart(2, '0')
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
const gems = () => '<span class="orn"><i></i>✦<i></i></span>'
export function home(s: Save) {
  const r = s.run
  return (
    '<header class="homebar"><span>' +
    icon('flask', 21) +
    tr('workshop') +
    '</span>' +
    ib('settings', 'gear', tr('settings')) +
    '</header><div class="homebody"><section class="mast">' +
    gems() +
    '<h1>' +
    tr('title') +
    '</h1><div class="wordmark">' +
    tr('brand') +
    '</div></section><div class="artwrap">' +
    labArt() +
    '</div><div class="tagline"><i></i>' +
    tr('tag') +
    '<i></i></div><div class="launch">' +
    btn(
      r ? 'resume' : 'new',
      icon(r ? 'play' : 'flask', 23) + '<strong>' + tr(r ? 'resume' : 'start') + '</strong>' + icon('arrow'),
      'primary start',
    ) +
    btn(
      'daily',
      icon('moon', 21) +
        '<strong>' +
        tr('daily') +
        '</strong><small>' +
        tr(s.profile.daily.played ? 'played' : 'unplayed') +
        '</small>' +
        icon('next', 15),
      'dailybtn',
    ) +
    (r ? btn('new', tr('newRun'), 'textbtn small') : '') +
    '</div><div class="login-gift">' +
    icon('sand', 15) +
    tr('streak').replace('{n}', fmt(s.profile.login.streak)) +
    '<i>·</i>' +
    tr('loginGift').replace('{n}', fmt(loginRewards[(s.profile.login.streak - 1) % 7] ?? 0)) +
    '</div><section class="homejournal"><h2><span></span>' +
    tr('journal') +
    '<span></span></h2><div class="navgrid">' +
    (['tasks', 'codex', 'awards', 'looks', 'stats'] as const)
      .map((k, i) =>
        btn(
          k,
          icon(['list', 'book', 'award', 'gem', 'stats'][i], 21) +
            '<span>' +
            tr(k) +
            '</span>' +
            (k === 'tasks'
              ? '<small class="task-count">' +
                missionGoals(s.profile.daily.day).filter((n, i) => s.profile.daily.progress[i] >= n).length +
                '/3</small>'
              : ''),
          'navbtn',
        ),
      )
      .join('') +
    '</div></section></div><div class="footorn"><i></i>◇<i></i></div>'
  )
}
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
export function choose(s: Save, hero: number, heat: number) {
  return (
    bar(tr('choose')) +
    '<div class="scroll">' +
    masteryCard(s, hero, true) +
    '<div class="sectionhead"><h2>' +
    tr('hero') +
    '</h2><small>' +
    s.profile.heroes.length +
    ' / ' +
    alchemists.length +
    '</small></div><div class="hero-gallery">' +
    heroText
      .map((e, i) =>
        btn(
          'hero',
          heroArt(i, 48) +
            '<b>' +
            txt(e) +
            '</b>' +
            (!s.profile.heroes.includes(i) ? icon('lock', 13) : hero === i ? icon('check', 13) : ''),
          'hero-token ' + (hero === i ? 'chosen' : ''),
          i,
        ),
      )
      .join('') +
    '</div><div class="sectionhead"><h2>' +
    tr('heat') +
    '</h2><span>' +
    heat +
    ' / 10</span></div><div class="steppers">' +
    btn('heat', '−', 'iconbtn', -1, heat <= 0) +
    '<strong>' +
    set('heat', heat) +
    '</strong>' +
    btn('heat', '+', 'iconbtn', 1, heat >= s.profile.heat) +
    '</div><small>' +
    tr('heatHint') +
    '</small></div><footer>' +
    btn('start', tr('begin') + icon('arrow'), 'primary', undefined, !s.profile.heroes.includes(hero)) +
    '</footer>'
  )
}
export function intro(r: Run) {
  const bi = r.boss ? bosses.indexOf(r.boss) : -1
  return (
    bar(tr('preview'), 'home') +
    '<div class="scroll centerIntro">' +
    (bi >= 0
      ? '<div class="keeper-brief">' +
        vista(keeperArt(bi, 120), '#dfb4a4') +
        '<h1>' +
        txt(bossText[bi]) +
        '</h1></div>'
      : lead(
          'pot',
          stageName(r),
          floor(r) + '　·　' + tr('stage').replace('{n}', String((r.round % 3) + 1)),
        )) +
    '<div class="panel">' +
    row(tr('objective'), fmt(r.target)) +
    row(tr('stepsCost'), String(r.steps)) +
    row(tr('hero'), txt(heroText[alchemists.indexOf(r.hero)])) +
    '</div><div class="note">' +
    icon(bi >= 0 ? 'fire' : 'flask') +
    '<div><b>' +
    (bi >= 0 ? txt(bossText[bi]) : tr('recipe')) +
    '</b><p>' +
    (bi >= 0 ? txt(bossText[bi], true) : tr('normal')) +
    (r.boss === 'picky' ? ' · ' + set('elements', r.picky) : '') +
    '</p></div></div>' +
    (r.daily
      ? '<div class="note">' +
        icon('moon') +
        '<div><b>' +
        tr('daily') +
        '</b><p>' +
        set('rule', r.rule) +
        '</p></div></div>'
      : '') +
    '</div><footer>' +
    btn('enter', tr('begin') + icon('arrow'), 'primary') +
    '</footer>'
  )
}
export function formula(chips: number, mult: number, score = handScore(chips, mult)) {
  if (score !== handScore(chips, mult)) return tr('legacyPoints').replace('{n}', fmt(score))
  const round = (chips * Math.round(mult * 1e6)) % 1e6 !== 0
  return (round ? '⌊' : '') + fmt(chips) + ' × ' + fmt(mult) + (round ? '⌋' : '') + ' = +' + fmt(score)
}
export const nearGoal = (r: Run, score = r.score) =>
  r.steps <= 3 && score < r.target && r.target - score < r.target * 0.2
export function chainLabel(r: Run) {
  const count = movesUntilBreak(r)
  return (
    '<span class="' +
    (r.combo >= 2 ? 'hot ' : '') +
    (r.combo && count === 1 ? 'fragile' : '') +
    '">' +
    icon('fire', 15) +
    tr('combo') +
    ' <b>' +
    (r.combo >= 2 ? '×' + fmt(r.combo) : r.combo || '—') +
    '</b>' +
    (r.combo ? '<small> · ' + count + ' ' + tr('break') + '</small>' : '') +
    '</span>'
  )
}
export function game(s: Save, r: Run, step: number, targeting: string) {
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
      (it ? 'filled' : '') +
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
      (it ? icon(relicIcon(it.id), 21) : '·') +
      '</button>'
    )
  }).join('')
  const potButtons = Array.from({ length: 2 }, (_, i) => {
    const it = r.items[i]
    return it
      ? ib(
          'potion',
          ['rotate', 'wand', 'flask', 'sun', 'sand', 'leaf', 'clock', 'gem', 'grid', 'star'][
            potions.indexOf(it)
          ],
          txt(potionText[potions.indexOf(it)]),
          i,
        )
      : '<button class="slot" data-act="potion" data-n="' +
          i +
          '" aria-label="' +
          tr('emptySlot') +
          '">·</button>'
  }).join('')
  const lessonTitle = (['step1', 'step2', 'step3'] as const)[step]
  const lessonGuide = (['lesson1', 'guide2', 'guide3'] as const)[step]
  const inventory =
    '<div class="inventory"><div><label>' +
    tr('relic') +
    (r.relics.length
      ? '<button class="set-track" data-act="setInfo" aria-label="' +
        tr('resonance') +
        '">' +
        (setCounts(r)
          .map((n, e) => (n ? glyphs[e] + Math.min(n, 3) + '/3' : ''))
          .filter(Boolean)
          .join(' ') || icon('gem', 12)) +
        '</button>'
      : '') +
    '</label><div class="slots">' +
    relicButtons +
    '</div></div><div><label>' +
    tr('item') +
    '</label><div class="slots potions">' +
    potButtons +
    '</div></div></div>'
  const shapes = r.tray.map((t, i) => (t && visible(r, i) ? form(t, r.boss === 'mirror') : null))
  const trayStyle =
    '--tray-rows:' +
    Math.max(1, ...shapes.map((s) => s?.h ?? 1)) +
    ';grid-template-columns:' +
    shapes.map((s) => 'minmax(0,' + Math.max(3, s?.w ?? 1) + 'fr)').join(' ')
  return (
    '<header class="gamebar">' +
    (tutorial ? ib('skip', 'back', tr('skip')) : ib('pause', 'pause', tr('pause'))) +
    '<div><small>' +
    (tutorial
      ? ''
      : waymark(
          s.profile.seals[alchemists.indexOf(r.hero)] ||
            masteryLevel(s.profile.mastery[alchemists.indexOf(r.hero)]),
          alchemists.indexOf(r.hero),
          17,
        ) + ' ') +
    (tutorial ? tr('tutorial') : floor(r)) +
    '</small><b>' +
    (tutorial
      ? step + 1 + ' / 3'
      : stageName(r) + (r.boss ? ' · ' + txt(bossText[bosses.indexOf(r.boss)]) : '')) +
    '</b></div>' +
    (tutorial
      ? '<i></i>'
      : btn('bag', icon('bag', 18) + '<b id="wallet">' + fmt(r.gold) + '</b>' + icon('coin', 14), 'gold')) +
    '</header>' +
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
    '"><div class="scorerow"><span id="score-caption">' +
    (closeToGoal ? tr('near').replace('{n}', fmt(remaining)) : tr('score')) +
    '</span><strong id="score">' +
    fmt(r.score) +
    '</strong>' +
    (tutorial ? '' : '<small>/ ' + fmt(r.target) + '</small>') +
    '</div>' +
    (tutorial ? '' : '<div class="track"><i style="width:' + progress + '%"></i></div>') +
    '<div class="hstats"><span id="steps">' +
    icon('clock', 15) +
    tr('moves') +
    ' <b>' +
    r.steps +
    '</b></span><div id="chain">' +
    chainLabel(r) +
    '</div></div></section>' +
    (tutorial ? '' : inventory) +
    '<div class="boardspace"><div class="boardframe"><canvas id="board" aria-label="' +
    tr('board') +
    '"></canvas><div id="estimate"></div><div id="spectacle" aria-live="polite"></div></div></div>' +
    '<div id="equation" aria-live="polite"><small id="proc">' +
    tr('ledger') +
    '</small><span class="math-line"><small>' +
    tr('power') +
    ' × ' +
    tr('mult') +
    '</small><b id="math" title="' +
    tr('rounded') +
    '">' +
    (r.last ? formula(r.last.chips, r.last.mult, r.last.score) : tr('emptyLedger')) +
    '</b></span></div>' +
    '<div class="gamebottom"><div class="sectionhead compact"><h2>' +
    icon('grid', 14) +
    tr('tray') +
    '</h2><small id="hint">' +
    (targeting || tr('miniTip')) +
    '</small></div><div class="tray" style="' +
    trayStyle +
    '">' +
    r.tray
      .map(
        (t, i) =>
          '<button class="piece ' +
          (t ? '' : 'empty') +
          '" aria-pressed="false" data-tile="' +
          i +
          '" aria-label="' +
          tr('piece') +
          ' ' +
          (i + 1) +
          '" ' +
          (!t || !visible(r, i) ? 'disabled' : '') +
          '>' +
          (t ? (visible(r, i) ? tileSvg(t, r.boss === 'mirror', p.settings.marks) : icon('lock')) : '·') +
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
export function shop(r: Run, canUndo: boolean) {
  return (
    bar(tr('shop'), 'pause', tag('coin', fmt(r.gold))) +
    '<div class="scroll"><div class="shopwin">' +
    badge('shop', 3) +
    '<div><b>' +
    tr(nodeKind(r) === 'shop' && !r.endless ? 'restStop' : 'cleared') +
    '</b><small>' +
    floor(r) +
    ' · ' +
    stageName(r) +
    '</small></div><strong>' +
    (r.reward ? '+' + r.reward + ' ' + icon('coin', 14) : icon('compass', 22)) +
    '</strong></div><div class="sectionhead"><h2>' +
    tr('shop') +
    '</h2>' +
    btn(
      'reroll',
      icon('rotate', 14) + tr('reroll') + ' ' + rollCost(r),
      'pill',
      undefined,
      r.gold < rollCost(r),
    ) +
    '</div>' +
    r.shop
      .map((o, i) =>
        btn(
          'offer',
          (o.piece
            ? '<span class="badge">' + tileSvg({ ...o.piece, spin: 0 }) + '</span>'
            : badge(
                o.kind === 'relic'
                  ? relicIcon(o.id)
                  : o.kind === 'enchant'
                    ? 'wand'
                    : o.kind === 'potion'
                      ? 'flask'
                      : 'bag',
                o.kind === 'relic' ? relics[o.id].rarity : i,
              )) +
            '<span><b>' +
            offerName(o) +
            '</b><small>' +
            offerDesc(o) +
            '</small></span><em>' +
            (o.sold ? tr('bought') : icon('coin', 14) + ' ' + o.cost) +
            '</em>',
          'entry stock',
          i,
          o.sold,
        ),
      )
      .join('') +
    '<div class="sectionhead"><h2>' +
    tr('equipped') +
    '</h2><small>' +
    r.relics.length +
    '/' +
    slots(r) +
    '</small></div>' +
    (r.relics
      .map((it, i) => btn('relic', icon(relicIcon(it.id), 16) + txt(relicText[it.id]), 'pill', i))
      .join('') || '<p>' + tr('noRelic') + '</p>') +
    (canUndo ? btn('undo', tr('undo'), 'pill') : '') +
    '</div><footer>' +
    btn('next', tr(r.endless ? 'next' : 'mapNext') + icon('arrow'), 'primary') +
    '</footer>'
  )
}
export function result(s: Save, r: Run) {
  const won = r.phase === 'won'
  return (
    bar(tr('record'), 'finish') +
    '<div class="scroll">' +
    (r.endless
      ? '<section class="endless-summary">' +
        vista(waymark(10, alchemists.indexOf(r.hero), 96), '#d9b779') +
        '<h2>' +
        tr('endRecord') +
        '</h2><div class="end-pair"><div>' +
        icon('compass', 22) +
        '<small>' +
        tr('endDepth') +
        '</small><b>' +
        fmt(endlessFloor(r)) +
        '</b><small>' +
        tr('oldRecord') +
        ' ' +
        fmt(r.previousEndless.floor) +
        '</small></div><div>' +
        icon('star', 22) +
        '<small>' +
        tr('endPoints') +
        '</small><b>' +
        fmt(endlessScore(r)) +
        '</b><small>' +
        tr('oldRecord') +
        ' ' +
        fmt(r.previousEndless.score) +
        '</small></div></div></section>'
      : lead(
          won ? 'award' : 'pot',
          tr(won ? 'win' : 'lost'),
          won
            ? floor(r)
            : tr(r.endReason === 'full' ? 'defeatFull' : 'defeatSteps') +
                ' · ' +
                tr('short').replace('{n}', fmt(Math.max(0, r.target - r.score))),
        )) +
    '<div class="panel">' +
    row(tr('stageOf'), floor(r) + ' · ' + stageName(r)) +
    '<section class="best-hand">' +
    (r.bestHand ? handThumbnail(r.bestHand) : '') +
    '<div><small>' +
    tr('best') +
    (r.best > s.recordAtStart ? ' <em>' + tr('newBest') + '</em>' : '') +
    '</small><strong>' +
    fmt(r.best) +
    '</strong>' +
    (r.bestHand ? '<b>' + formula(r.bestHand.chips, r.bestHand.mult, r.bestHand.score) + '</b>' : '') +
    '</div></section>' +
    row(tr('total'), fmt(r.total)) +
    row(tr('sand'), '+' + s.sandEarned) +
    (r.daily ? row(tr('dailyBest'), fmt(s.profile.daily.best)) : '') +
    '</div>' +
    masteryCard(s, alchemists.indexOf(r.hero)) +
    (s.unlocks.length
      ? '<div class="sectionhead"><h2>' +
        tr('newUnlock') +
        '</h2></div><div class="wrap">' +
        s.unlocks
          .map((k) =>
            tag(
              k[0] === 'a' ? 'award' : 'flask',
              k[0] === 'a' ? set('achievement', Number(k.slice(1))) : txt(heroText[Number(k.slice(1))]),
            ),
          )
          .join('') +
        '</div>'
      : '') +
    '</div><footer>' +
    btn('retry', tr('retry') + icon('arrow'), 'primary') +
    (r.daily ? btn('share', icon('share') + tr('share'), 'btn') : '') +
    (r.items.includes('sand') && s.undo && !r.boss && !won ? btn('undo', tr('undo'), 'btn') : '') +
    (won ? btn('endless', tr('endless'), 'btn') : '') +
    btn('finish', tr('home'), 'textbtn') +
    '</footer>'
  )
}
export function settings(s: Save) {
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
    row(tr('marks'), btn('marks', tr(st.marks ? 'on' : 'off'), 'pill')) +
    range('music') +
    range('sound') +
    '</div>' +
    btn('learn', icon('book') + tr('learn'), 'btn') +
    '</div>'
  )
}
export const codexArt = (tab: number, id: number, size: number) =>
  tab === 0
    ? relicArt(id, size)
    : tab === 2
      ? keeperArt(id, size)
      : tab === 3
        ? heroArt(id, size)
        : icon(
            ['coin', 'gem', 'sun', 'star', 'leaf', 'rotate', 'grid', 'leaf', 'fire', 'drop', 'leaf', 'coin'][
              id
            ],
            size,
          )
export function library(screen: Screen, s: Save, tab: number) {
  const p = s.profile
  let content = ''
  if (screen === 'tasks') {
    content =
      '<div class="sectionhead"><h2>' +
      p.daily.day +
      '</h2>' +
      tag('star', fmt(p.sand)) +
      '</div>' +
      missionGoals(p.daily.day)
        .map(
          (n, i) =>
            '<div class="panel mission"><b>' +
            set('mission', i).replace('{n}', fmt(n)) +
            '</b><small>' +
            Math.min(n, p.daily.progress[i]) +
            ' / ' +
            fmt(n) +
            '　·　' +
            tr('sand') +
            ' +5</small>' +
            btn(
              'claim',
              tr(p.daily.claimed[i] ? 'claimed' : 'claim'),
              'pill',
              i,
              p.daily.claimed[i] || p.daily.progress[i] < n,
            ) +
            '</div>',
        )
        .join('')
  }
  if (screen === 'stats')
    content =
      '<div class="panel">' +
      statKeys.map((k, i) => row(set('stats', i), fmt(p.stats[k]))).join('') +
      row(tr('endDepth'), fmt(p.endless.floor)) +
      row(tr('endPoints'), fmt(p.endless.score)) +
      '</div>'
  if (screen === 'looks')
    content =
      '<div class="sectionhead"><h2>' +
      tr('theme') +
      '</h2>' +
      tag('star', fmt(p.sand)) +
      '</div>' +
      [0, 1, 2]
        .map(
          (i) =>
            '<div class="theme-card theme' +
            i +
            '"><div class="swatch"></div><b>' +
            set('theme', i) +
            '</b>' +
            btn(
              'theme',
              p.theme === i
                ? tr('active')
                : p.themes.includes(i)
                  ? tr('use')
                  : tr('obtain') + ' · ' + i * 10 + ' ' + tr('sand'),
              'pill',
              i,
              p.theme === i || (!p.themes.includes(i) && p.sand < i * 10),
            ) +
            '</div>',
        )
        .join('')
  if (screen === 'awards')
    content =
      '<div class="sectionhead"><h2>' +
      tr('progress') +
      '</h2><small>' +
      p.achievements.length +
      ' / ' +
      achievementRules.length +
      '</small></div>' +
      achievementRules
        .map(
          ([k, n], i) =>
            '<div class="entry">' +
            badge(p.achievements.includes(i) ? 'award' : 'lock', p.achievements.includes(i) ? 3 : 1) +
            '<span><b>' +
            set('achievement', i) +
            '</b><small>' +
            set('stats', statKeys.indexOf(k)) +
            ' · ' +
            fmt(Math.min(n, p.stats[k])) +
            ' / ' +
            fmt(n) +
            ([6, 11, 17, 22].includes(i) ? ' · ' + txt(relicText[38 + [6, 11, 17, 22].indexOf(i)]) : '') +
            '</small></span></div>',
        )
        .join('')
  if (screen === 'codex') {
    const data = [relicText, enchantText, bossText, heroText][tab]
    content =
      '<div class="sectionhead"><h2>' +
      tr('collection') +
      '</h2><strong>' +
      Math.floor((100 * p.seen.flat().length) / codexTotals.reduce((a, b) => a + b, 0)) +
      '%</strong></div>' +
      '<div class="tabs">' +
      (['relic', 'enchant', 'boss', 'hero'] as const)
        .map((k, i) => btn('tab', tr(k), 'pill ' + (i === tab ? 'chosen' : ''), i))
        .join('') +
      '</div><div class="sectionhead"><h2>' +
      tr('seen') +
      '</h2><small>' +
      p.seen[tab].length +
      ' / ' +
      data.length +
      ' · ' +
      Math.floor((100 * p.seen[tab].length) / data.length) +
      '%' +
      '</small></div><p class="codex-prize">' +
      icon('award', 16) +
      ' ' +
      (p.titles.includes(tab)
        ? collectionTitles[tab][lng] + ' · ' + tr('claimed')
        : tr('codexGift') + ' · ' + collectionTitles[tab][lng]) +
      '</p>' +
      '<div class="codex-grid">' +
      data
        .map((e, i) => {
          const known = p.seen[tab].includes(i)
          return btn(
            'codexInfo',
            (known ? codexArt(tab, i, 46) : icon('lock', 23)) +
              '<b>' +
              (known ? txt(e) : '№ ' + num(i + 1)) +
              '</b>',
            'codex-tile',
            i,
            !known,
          )
        })
        .join('') +
      '</div>'
  }
  return bar(tr(screen as Key)) + '<div class="scroll">' + content + '</div>'
}
export function pouch(r: Run, action = '', marks = true, exclude = -1) {
  return (
    '<div class="pouch">' +
    r.deck
      .map((p) =>
        btn(
          action || 'pouchInfo',
          tileSvg({ ...p, spin: 0 }, false, marks) +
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
