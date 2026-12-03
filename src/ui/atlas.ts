import { bosses, enchants, potions, type NodeKind, type Run } from '../core/model'
import { accessible, nodeKind, ordinary } from '../core/route'
import { eventArt, keeperArt, landmarkArt, relicArt, vista } from '../render/portraits'
import { keeperRules, nodeBadges, eventDeals } from '../i18n/symbols'
import { level } from '../core/game'
import { relics, relicElement } from '../core/relics'
import { bossText, enchantText, relicText, potionText } from '../i18n/catalog'
import { encounters, nodeText, regionNames } from '../i18n/atlas'
import { atlasPaper, nodeX, nodeY, siteColor, trail } from '../render/atlas'
import { iconControl, control } from './controls'
import { labelled, relicRecipe } from './illustrations'
import { fusionBadge, fusionStation } from './fusion'
import { specimen } from '../render/specimens'
import { icon, tileSvg } from '../render/art'
import { bar, btn, floor, fmt, lng, set, tag, tr, txt } from './views'

export function stageName(r: Run) {
  const kind = !r.endless && nodeKind(r)
  return kind ? txt(nodeText[kind]) : set('stages', r.round % 3)
}
export function relicTheme(id: number) {
  const index = relicElement(id)
  return index < 0 ? '' : set('elements', index)
}
function medallion(kind: NodeKind, size = 36) {
  return (
    '<span aria-hidden="true" class="site-medal" style="--tint:' +
    siteColor[kind] +
    '">' +
    landmarkArt(kind, size) +
    '</span>'
  )
}
export function atlas(r: Run, focus: number, guide = false, fusionGuide = -1) {
  const route = r.route,
    depth = route.path.length,
    choices = route.rows[depth]
  const col = accessible(route, focus) ? focus : choices.findIndex((_, i) => accessible(route, i))
  const selected = choices[col],
    layer = level(r),
    bossIndex = bosses.indexOf(r.order[(layer - 1) % 8]),
    boss = bossText[bossIndex]
  let roads = '',
    markers = ''
  for (let d = 0; d < 3; d++) {
    route.rows[d].forEach((kind, i) => {
      const x = nodeX(d, i),
        y = nodeY(d)
      const parents = d
        ? route.rows[d - 1].map((_, j) => j).filter((j) => d === 2 || Math.abs(j - i) <= 1)
        : [-1]
      for (const parent of parents) {
        const reached = d === 0 || route.path[d - 1] === parent
        const state =
          reached && route.path[d] === i
            ? 'visited'
            : reached && d === depth
              ? i === col
                ? 'selected'
                : 'open'
              : ''
        roads += trail(d ? nodeX(d - 1, parent) : 50, d ? nodeY(d - 1) : 91, x, y, state)
      }
      const available = d === depth && accessible(route, i),
        visited = route.path[d] === i
      markers +=
        '<button class="atlas-node ' +
        (visited ? 'visited ' : available ? 'open ' : 'future ') +
        (available && i === col ? 'selected' : '') +
        '" style="left:' +
        x +
        '%;top:' +
        y +
        '%;--tint:' +
        siteColor[kind] +
        '" aria-label="' +
        txt(nodeText[kind]) +
        '" ' +
        (available
          ? 'data-act="focusNode" data-n="' + i + '" aria-pressed="' + (i === col) + '"'
          : 'data-act="mapLegend" data-n="' + (d * 3 + i) + '"') +
        '>' +
        '<i>' +
        (kind === 'boss' ? keeperArt(bossIndex, 64) : landmarkArt(kind, 54)) +
        '</i>' +
        (visited ? '<em>' + icon('check', 10) + '</em>' : '') +
        (guide && available && i === col ? '<span class="route-guide">' + icon('hand', 26) + tr('chartPick') + '</span>' : '') +
        '</button>'
    })
  }
  return (
    bar(tr('atlas'), 'home', tag('coin', fmt(r.gold))) +
    '<header class="atlas-heading"><div><small>' +
    floor(r) +
    '</small><h1>' +
    regionNames[(layer - 1) % 8][lng] +
    '</h1></div><div class="route-pips" aria-label="' +
    tr('stage').replace('{n}', String(depth + 1)) +
    '">' +
    [0, 1, 2].map((i) => '<i class="' + (i <= depth ? 'on' : '') + '"></i>').join('') +
    '</div></header>' +
    control('forecast', keeperArt(bossIndex, 54) + '<b>' + txt(boss) + '</b>' + icon('book', 20),
      tr('keeperRule') + ' · ' + txt(boss) + ' · ' + keeperRules[bossIndex][lng], 'btn keeper-strip label-on-hold', bossIndex) +
    '<section class="atlas-field">' +
    atlasPaper(layer) +
    '<svg class="map-roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    roads +
    '</svg>' +
    markers +
    labelled(icon('compass', 19), tr('startPoint'), 'origin-pin') + '</section>' +
    '<section class="stop-summary">' +
    labelled(medallion(selected, 45), nodeBadges[selected][lng]) +
    '<div><h2>' + txt(nodeText[selected]) + '</h2></div>' +
    iconControl('stopInfo', 'book', tr('details') + ' · ' + nodeBadges[selected][lng], 'pill', col) +
    '</section>' +
    fusionStation(r, fusionGuide) +
    '<footer>' +
    (focus >= 0 && !ordinary(selected)
      ? btn('travel', tr('sail') + ' · ' + txt(nodeText[selected]) + icon('arrow'), 'primary', col)
      : labelled(icon('hand', 20) + icon('book', 16), tr('holdNode'), 'route-caption')) +
    '</footer>'
  )
}
function siteHeader(kind: NodeKind, title: string, art: string) {
  return (
    '<section class="illustrated-stop">' +
    vista(
      art,
      siteColor[kind],
      kind === 'camp' ? 'grove' : kind === 'chest' || kind === 'elite' ? 'vault' : 'stars',
    ) +
    '<h1>' +
    title +
    '</h1></section>'
  )
}
export function encounterScreen(r: Run, discovered: number[] = [], fusionGuide = -1) {
  const kind = nodeKind(r)
  const top = bar(floor(r), 'home', tag('coin', fmt(r.gold)))
  if (r.phase === 'reward') {
    const elite = kind === 'elite',
      site = elite ? 'elite' : 'chest'
    return (
      top +
      '<div class="site-body reward-room">' +
      siteHeader(site, tr(elite ? 'rewardElite' : 'rewardChest'), landmarkArt(site, 140)) +
      '<div class="reward-cabinet">' +
      r.route.gifts
        .map((id) => {
          const def = relics[id]
          return btn(
            'inspectGift',
            '<small>' +
              set('rarity', def.rarity) +
              '</small><i>' +
              relicArt(id, 66) +
              '</i><b>' +
              txt(relicText[id]) +
              '</b><em>' +
              labelled(relicRecipe(id), txt(relicText[id], true)) +
              '</em>' + fusionBadge(r, id, discovered),
            'relic-card rarity-' + def.rarity,
            id,
          )
        })
        .join('') +
      '</div><small class="cabinet-help">' +
      tr('pickRelic') +
      '</small>' + fusionStation(r, fusionGuide) + '</div>' +
      (!elite ? '<footer>' + btn('gift', icon('coin') + tr('takeCoins'), 'btn', -1) + '</footer>' : '')
    )
  }
  if (r.phase === 'camp')
    return (
      top +
      '<div class="site-body">' +
      siteHeader('camp', tr('rest'), landmarkArt('camp', 142)) +
      '<div class="camp-options">' +
      btn(
        'campEtch',
        specimen('enchant', enchants.indexOf(r.route.enchant), 48) +
          '<b>' +
          tr('campEtch') +
          '</b><small>' +
          txt(enchantText[enchants.indexOf(r.route.enchant)]) +
          ' ×1</small>',
        'site-option',
      ) +
      btn(
        'campCut',
        icon('bag', 48) + '<b>' + tr('remove') + '</b><small>−2</small>',
        'site-option',
        undefined,
        r.deck.length < 3,
      ) +
      '</div></div>'
    )
  const index = r.route.event,
    e = encounters[index],
    done = r.route.outcome !== undefined
  const finds = r.route.finds
  const discoveries =
    done && finds
      ? '<div class="event-finds">' +
        finds.relics.map((id) => relicArt(id, 42) + txt(relicText[id])).join(' ') +
        finds.pieces
          .map((id) => {
            const p = r.deck.find((piece) => piece.id === id)!
            return (
              '<span>' +
              tileSvg({ ...p, spin: 0 }) +
              (p.enchant ? txt(enchantText[enchants.indexOf(p.enchant)]) : set('elements', p.element)) +
              '</span>'
            )
          })
          .join('') +
        (finds.potion ? tag('flask', txt(potionText[potions.indexOf(finds.potion)])) : '') +
        '</div>'
      : ''
  return (
    top +
    '<div class="site-body">' +
    siteHeader('event', e[lng], eventArt(index, 146)) +
    (done
      ? '<div class="event-choice">' +
        icon('check', 30) +
        '<b>' +
        tr(r.route.accepted ? 'eventTaken' : 'eventPassed') +
        '</b>' +
        tag('coin', (r.route.outcome! >= 0 ? '+' : '') + r.route.outcome) +
        '</div>' +
        discoveries
      : '<div class="camp-options">' +
        btn(
          'inspectDeal',
          eventArt(index, 58) +
            '<b>' +
            tr('offerDeal') +
            '</b><small>' +
            eventDeals[index][lng] +
            '</small>',
          'site-option',
        ) +
        btn('bargain', icon('coin', 48) + '<b>' + tr('gold') + '</b><small>+1</small>', 'site-option', 1) +
        '</div>') +
    '</div>' +
    (done ? '<footer>' + btn('next', tr('mapNext') + icon('arrow'), 'primary') + '</footer>' : '')
  )
}
