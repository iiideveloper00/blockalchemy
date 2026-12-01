import { skyLinks, titleName } from './progression'
import { alchemists, bosses, type Run, type Offer, type NodeKind } from '../core/model'
import { clearStars, level } from '../core/game'
import { nodeKind } from '../core/route'
import { slots, rollCost } from '../core/shop'
import {
  endlessFloor,
  endlessScore,
  loginRewards,
  masteryLevel,
  missionGoals,
  type Save,
} from '../core/profile'
import { bossText, heroText, potionText, relicText } from '../i18n/catalog'
import { keeperRules } from '../i18n/symbols'
import { icon, handThumbnail } from '../render/art'
import { heroArt, keeperArt, landmarkArt, relicArt } from '../render/portraits'
import { specimen } from '../render/specimens'
import { modeMiniature } from './modes'
import { workshop, stall, chamber, outcome } from '../render/scenes'
import { stageName } from './atlas'
import { goalCards } from './loop'
import { btn, bar, floor, fmt, formula, ib, lng, offerDesc, offerName, set, tr, txt } from './views'
import {
  control,
  emblem,
  gem,
  labelled,
  mistRule,
  moonBadge,
  offerArt,
  offerRecipe,
  rarityName,
  rim,
  stars,
  strip,
} from './illustrations'

const artwork = (body: string, name: string, cls = '') => labelled(body, name, 'art-panel ' + cls)
const metric = (key: string, value: string, label: string) =>
  labelled(icon(key, 19) + '<b>' + value + '</b>', label + ' ' + value, 'metric')
const foot = (a: string, label: string) => '<footer>' + btn(a, label + icon('arrow'), 'primary') + '</footer>'
export function home(s: Save, hero: number) {
  const p = s.profile,
    streak = p.login.streak,
    day = (Math.max(1, streak) - 1) % 7
  const sel = s.run ? alchemists.indexOf(s.run.hero) : hero
  const launch = s.run ? 'resume' : 'new',
    name = tr(s.run ? 'resume' : 'adventure')
  const missions = missionGoals(p.daily.day).filter((goal, i) => p.daily.progress[i] >= goal).length
  const journal = (['tasks', 'codex', 'awards', 'looks', 'stats'] as const)
    .map((k, i) => {
      const count =
        k === 'tasks' ? missions + '/3' : k === 'awards' && p.achievements.length ? p.achievements.length : ''
      return control(
        k,
        emblem(['list', 'journal', 'award', 'gem', 'stats'][i], 38) +
          (count !== '' ? '<small>' + count + '</small>' : ''),
        tr(k) + (count !== '' ? ' ' + count : ''),
        'journal-key',
      )
    })
    .join('')
  return (
    '<header class="homebar">' +
    skyLinks(p) +
    (s.run ? control('new', icon('flask'), tr('newRun'), 'iconbtn') : '') +
    ib('settings', 'gear', tr('settings')) +
    '</header>' +
    '<main class="studio"><div class="mast"><h1>' +
    tr('title') +
    '</h1><div class="wordmark">' +
    tr('brand') +
    '</div></div>' +
    (p.sky.title >= 0 ? '<small class="worn-title">'+titleName(p.sky.title)+'</small>' : '') +
    artwork(workshop(sel, p.sky.pot, p.sky.frame), tr('workshop') + ' · ' + txt(heroText[sel])) +
    '<div class="studio-launch">' +
    control(launch, modeMiniature('adventure') + '<strong>' + name + '</strong>', name, 'start-card') +
    control(
      'trials',
      modeMiniature('trials') + '<b>' + tr('trials') + '</b>',
      tr('trials'),
      'mode-card trial-card',
    ) +
    control('zen', modeMiniature('zen') + '<b>' + tr('zen') + '</b>', tr('zen'), 'mode-card zen-card') +
    control(
      'daily',
      moonBadge(p.daily.played) + '<b>' + tr('daily') + '</b>',
      tr('daily') + ' · ' + tr(p.daily.played ? 'played' : 'unplayed'),
      'moon-card',
    ) +
    '</div>' +
    control(
      'loginInfo',
      icon('gemdust', 19) +
        '<span class="gem-track">' +
        loginRewards.map((_, i) => gem(i <= day, i === 6 ? 2 : 0, 24)).join('') +
        '</span><b>' +
        streak +
        '</b>',
      tr('streak').replace('{n}', fmt(streak)) +
        ' · ' +
        tr('loginGift').replace('{n}', fmt(loginRewards[day])),
      'streak-track',
    ) +
    '<nav class="journal-rail" aria-label="' +
    tr('journal') +
    '">' +
    journal +
    '</nav></main>'
  )
}

const startingRecipes = [
  '',
  '',
  'coin +5',
  'cell → rotate',
  'dice → gem',
  'cell +8 sand',
  'bag → wand',
  'grid +3 mult',
]
const unlockRecipes = ['', '', 'coin 30', 'compass 4', 'flask 10,000', 'award 1', 'elite 2', 'omen 3']
export function choose(s: Save, hero: number, heat: number) {
  const p = s.profile,
    name = txt(heroText[hero]),
    known = p.heroes.includes(hero),
    lv = masteryLevel(p.mastery[hero])
  const recipe =
    hero === 0 ? specimen('potion', 1, 32) : hero === 1 ? relicArt(0, 32) : strip(startingRecipes[hero])
  const tone = ['#b8d6b6', '#e7b48d', '#d1bf88', '#d3b7df', '#b9cfdd', '#b9cba5', '#e3b69d', '#a8ced5'][hero]
  const art = heroArt(hero, 170).replace('class="figure"', `class="figure ${known ? '' : 'silhouette'}"`)
  const starter = known
    ? hero === 0
      ? txt(potionText[1])
      : hero === 1
        ? txt(relicText[0])
        : txt(heroText[hero], true)
    : set('unlock', hero)
  return (
    bar(tr('choose')) +
    '<main class="selection gallery-stack"><section class="character-card">' +
    control(
      'heroInfo',
      chamber(art, tone) + (known ? '' : '<span class="portrait-lock">' + icon('lock', 25) + '</span>'),
      name + ' · ' + tr('details'),
      'portrait-button',
      hero,
    ) +
    '<div class="character-caption">' +
    control('hero', icon('back'), tr('prevCard'), 'iconbtn', (hero + 7) % 8) +
    '<div><small>' +
    String(hero + 1).padStart(2, '0') +
    ' / 08</small><h1>' +
    name +
    '</h1></div>' +
    control('hero', icon('next'), tr('nextCard'), 'iconbtn', (hero + 1) % 8) +
    '</div>' +
    '<div class="character-perks">' +
    control(
      'heroInfo',
      known ? recipe : icon('lock') + strip(unlockRecipes[hero]),
      starter,
      'ingredient-chip',
      hero,
    ) +
    control('masterInfo', stars(known ? lv : 0, 10, 13), tr('mastery') + ' ' + lv, 'ingredient-chip') +
    '</div></section>' +
    '<div class="heat-dial">' +
    control('heat', icon('back'), tr('heat'), 'iconbtn', -1, heat === 0) +
    control(
      'heatInfo',
      icon('fire') + '<b>' + tr('heatLevel').replace('{n}', String(heat)) + '</b>',
      tr('heat') + ' · ' + set('heat', heat),
      'plain-key',
    ) +
    control('heat', icon('next'), tr('heat'), 'iconbtn', 1, heat >= p.heat) +
    '</div></main><footer>' +
    btn('start', tr('begin') + icon('arrow'), 'primary', undefined, !known) +
    '</footer>'
  )
}
const rules = [
  'cell ×6',
  '',
  'cell → rotate',
  'star → target',
  'cell ≥4',
  'star +0',
  'grid 6×6',
  'sand 4 → −1 coin',
  'sand 5 → +1 cell',
  'cell 2 → ×0 fire',
  'sand −3',
  'sand 4 → +2 cell',
  'cell ×6 star +0',
  'cell ≥4 coin −1 sand −3',
]
export function intro(r: Run) {
  const i = r.boss ? bosses.indexOf(r.boss) : -1
  const title = i < 0 ? stageName(r) : txt(bossText[i])
  const kind = r.endless ? (r.round % 3 === 1 ? 'large' : 'small') : nodeKind(r) || 'small'
  const art = i < 0 ? landmarkArt(kind, 160) : keeperArt(i, 160)
  const rule =
    i === 1
      ? mistRule()
      : strip(
          i < 0
            ? 'lines → target'
            : i === 3
              ? ['fire', 'drop', 'leaf', 'metal'][r.picky] + ' → target'
              : rules[i],
        )
  return (
    bar(
      tr('preview'),
      'home',
      labelled(icon('compass', 16) + ' ' + level(r) + ' · ' + (1 + (r.round % 3)), floor(r), 'counter'),
    ) +
    '<main class="brief gallery-stack">' +
    artwork(chamber(art, i < 0 ? '#a7cbb8' : '#c3afc9', 'keeper'), title) +
    '<h1>' +
    title +
    '</h1><div class="large-score">' +
    labelled(icon('target', 26), tr('objective')) +
    '<strong>' +
    fmt(r.target) +
    '</strong></div>' +
    '<div class="brief-rules">' +
    metric('sand', fmt(r.steps), tr('stepsCost')) +
    control('stageRule', rule + icon('book', 15), i < 0 ? tr('normal') : keeperRules[i][lng], 'recipe-key') +
    (r.daily ? control('dailyRule', icon('moon'), set('rule', r.rule), 'iconbtn') : '') +
    '</div></main>' +
    foot('enter', tr('begin'))
  )
}
export function shop(r: Run, canUndo: boolean) {
  const offers = r.shop
    .map((o, i) => {
      const rarity = o.kind === 'relic' ? rim(o.id) : ''
      const name = offerName(o)
      return control(
        'offer',
        '<span class="stock-art">' +
          offerArt(o, 78) +
          '</span><span class="stock-ribbon">' +
          '<b>' +
          name +
          '</b><i>' +
          icon(o.sold ? 'check' : 'coin', 15) +
          (o.sold ? '' : fmt(o.cost)) +
          '</i></span>' +
          offerRecipe(o),
        name +
          (o.kind === 'relic' ? ' · ' + rarityName(o.id) : '') +
          ' · ' +
          (o.sold ? tr('bought') : fmt(o.cost) + ' ' + tr('gold')),
        'stock-card' + rarity,
        i,
        !!o.sold,
      )
    })
    .join('')
  const held = Array.from({ length: slots(r) }, (_, i) => {
    const item = r.relics[i]
    return control(
      'relic',
      item ? relicArt(item.id, 32) : icon('gem', 14),
      item ? txt(relicText[item.id]) : tr('emptySlot'),
      'held-tile' + (item ? rim(item.id) : ' vacant'),
      i,
    )
  }).join('')
  return (
    bar(
      tr('shop'),
      'pause',
      labelled(icon('coin') + '<b>' + fmt(r.gold) + '</b>', tr('gold') + ' ' + r.gold, 'counter'),
    ) +
    '<main class="market">' +
    artwork(stall(), tr('shop')) +
    '<div class="market-grid">' +
    offers +
    control(
      'reroll',
      emblem('dice', 39) + '<span>' + icon('coin', 15) + ' ' + rollCost(r) + '</span>',
      tr('reroll') + ' · ' + rollCost(r) + ' ' + tr('gold'),
      'reroll-card',
      undefined,
      r.gold < rollCost(r),
    ) +
    '</div><div class="held" aria-label="' +
    tr('equipped') +
    '">' +
    held +
    control('stockBag', icon('bag'), tr('bag'), 'held-tile bag-target') +
    (canUndo ? ib('undo', 'sand', tr('undo')) : '') +
    '</div></main>' +
    foot('next', tr(r.endless ? 'next' : 'mapNext'))
  )
}
export function offerBack(o: Offer) {
  return (
    '<div class="card-reverse' +
    (o.kind === 'relic' ? rim(o.id) : '') +
    '">' +
    '<div class="reverse-art">' +
    offerArt(o, 102) +
    '</div>' +
    offerRecipe(o) +
    (o.kind === 'relic' ? '<small>' + rarityName(o.id) + '</small>' : '') +
    '<p>' +
    offerDesc(o) +
    '</p><small>' +
    tr('formulaGuide') +
    '</small></div>'
  )
}
function mapStrip(r: Run) {
  const idx = r.round % 3,
    keeper = bosses.indexOf(r.order[Math.floor(r.round / 3) % 8])
  const stops = Array.from({ length: 3 }, (_, i) => {
    const col = r.route.path[i],
      kind: NodeKind = i === 2 ? 'boss' : r.route.rows[i]?.[col] || (i === 0 ? 'small' : 'large')
    const art = i === 2 ? keeperArt(keeper, 38) : i > idx ? icon('compass', 24) : landmarkArt(kind, 32)
    return (
      '<span class="map-station ' +
      (i <= idx ? 'visited' : '') +
      '">' +
      art +
      (i === idx ? '<i>' + icon('check', 12) + '</i>' : '') +
      '</span>'
    )
  }).join('<i class="map-link"></i>')
  return labelled(
    icon('compass', 16) + '<b>' + level(r) + '</b>' + stops,
    floor(r) + ' · ' + tr('stage').replace('{n}', String(idx + 1)) + ' · ' + txt(bossText[keeper]),
    'map-strip',
  )
}
export function clearance(r: Run, s: Save) {
  const n = clearStars(r.score, r.target),
    bonus = Math.min(5, r.steps)
  return (
    bar(
      tr('stageEnd'),
      'home',
      labelled(icon('target', 16) + ' ' + fmt(r.target), tr('objective'), 'counter'),
    ) +
    '<main class="clearance gallery-stack"><section class="clear-print">' +
    artwork(outcome('clear'), tr('cleared')) +
    control('ratingInfo', stars(n, 3, 46), tr('grade') + ' · ' + n, 'rating-key') +
    '</section><h1>' +
    tr('cleared') +
    '</h1>' +
    '<div class="large-score">' +
    fmt(r.score) +
    '</div><div class="reward-purse">' +
    rewardCount('coin', r.gold, r.reward, tr('gold')) +
    rewardCount('gemdust', s.profile.sand, 1, tr('sand')) +
    '</div>' +
    labelled(
      strip('sand ' + r.steps + ' → +' + bonus + ' coin'),
      tr('stepCoins') + ' ' + bonus,
      'step-exchange',
    ) +
    mapStrip(r) +
    '</main>' +
    '<footer class="result-actions">' +
    btn(
      'continueClear',
      tr(r.phase === 'shop' ? 'nextShop' : r.phase === 'reward' ? 'rewardElite' : 'record') + icon('arrow'),
      'primary',
    ) +
    control('share', icon('share'), tr('share'), 'action-tile') +
    '</footer>'
  )
}
function rewardCount(key: string, total: number, delta: number, label: string) {
  return labelled(
    '<span class="award-source">' +
      icon(key, 26) +
      '<em>+' +
      fmt(delta) +
      '</em></span><i>' +
      icon('arrow', 15) +
      '</i><b data-balance="' +
      total +
      '" data-gain="' +
      delta +
      '">' +
      fmt(total) +
      '</b>',
    label + ' +' + delta + ' · ' + total,
    'reward-count',
  )
}
export function result(s: Save, r: Run) {
  const won = r.phase === 'won',
    diff = Math.max(0, r.target - r.score),
    title = tr(won ? 'win' : 'lost')
  const info = control('resultInfo', icon('book'), tr('details'), 'iconbtn')
  const best = r.bestHand
  const metrics =
    metric('target', fmt(r.total), tr('total')) +
    metric('gemdust', '+' + fmt(s.sandEarned), tr('sand')) +
    (r.daily
      ? metric('moon', fmt(s.profile.daily.best), tr('dailyBest'))
      : metric('compass', fmt(level(r)), floor(r))) +
    control(
      'resultInfo',
      emblem(s.unlocks.length ? 'award' : 'journal', 25) + '<b>' + s.unlocks.length + '</b>',
      tr('newUnlock'),
      'metric',
    )
  return (
    bar(tr('record'), 'finish', info) +
    '<main class="result-print gallery-stack">' +
    artwork(outcome(won ? 'won' : 'lost'), title) +
    '<h1>' +
    title +
    '</h1>' +
    (!won
      ? '<div class="gap-caption">' +
        labelled(icon('target', 15) + ' ' + fmt(r.score) + ' / ' + fmt(r.target), tr('objective')) +
        '<b>' +
        tr('scoreGap').replace('{n}', fmt(diff)) +
        '</b></div><div class="score-gap" role="img" aria-label="' +
        tr('scoreGap').replace('{n}', fmt(diff)) +
        '"><i style="width:' +
        Math.min(100, (100 * r.score) / r.target) +
        '%"></i></div>'
      : '') +
    (r.endless
      ? '<div class="endless-badges">' +
        metric(
          'infinity',
          fmt(endlessFloor(r)) + ' / ' + fmt(r.previousEndless.floor),
          tr('endDepth') + ' / ' + tr('oldRecord'),
        ) +
        metric(
          'target',
          fmt(endlessScore(r)) + ' / ' + fmt(r.previousEndless.score),
          tr('endPoints') + ' / ' + tr('oldRecord'),
        ) +
        '</div>'
      : '') +
    '<div class="hand-print">' +
    (best ? labelled(handThumbnail(best, s.profile.settings.marks), tr('best')) : emblem('grid', 68)) +
    '<div><small>' +
    tr('best') +
    (r.best > s.recordAtStart ? ' ' + labelled(icon('award', 17), tr('newBest')) : '') +
    '</small><strong>' +
    fmt(r.best) +
    '</strong>' +
    (best ? '<span>' + formula(best.chips, best.mult, best.score) + '</span>' : '') +
    '</div></div>' +
    '<div class="medal-grid">' +
    metrics +
    '</div>' + goalCards(s, alchemists.indexOf(r.hero)) + '</main><footer class="result-actions">' +
    btn('retry', icon('rotate') + tr('retry'), 'primary') +
    (won ? control('endless', icon('infinity'), tr('endless'), 'action-tile') : '') +
    control('share', icon('share'), tr('share'), 'action-tile') +
    (r.items.includes('sand') && s.undo && !r.boss && !won
      ? control('undo', icon('sand'), tr('undo'), 'action-tile')
      : '') +
    '</footer>'
  )
}
