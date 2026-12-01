import { seasonDate, mutations, weekly, type Mutation } from '../core/calendar'
import {
  edition,
  equipped,
  hasLook,
  sectionOf,
  sections,
  source,
  starts,
  tierXP,
  type Reward,
} from '../core/progression'
import type { Profile } from '../core/profile'
import { skyWords, lookNames, seasonNames, skyEvents, starTitles } from '../i18n/progression'
import { icon, tileSvg } from '../render/art'
import { boardInks, boardEtch } from '../render/finishes'
import { eventMedal, frameArt, giftArt, lookArt, potArt, skyChart } from '../render/skyArt'
import { figure } from '../render/alchemists'
import { bar, fmt, ib, lng, set, tr } from './views'
import { control, labelled, strip } from './illustrations'

export const word = (key: keyof typeof skyWords, n?: number) => skyWords[key][lng].replace('{n}', String(n))
export const titleName = (id: number) => starTitles[id]?.[lng] ?? ''
const rewardName = (r: Reward, plate: number) =>
  r.kind === 'look'
    ? lookNames[r.value][lng]
    : r.kind === 'title'
      ? titleName(plate * 4 + r.value)
      : (r.kind === 'dust' ? tr('sand') : word('tickets')) + ' × ' + r.value
export const nextTier = (p: Profile) => {
  const i = edition(p.sky.season).rewards.findIndex((_, i) => !p.sky.claimed.includes(i))
  return i < 0 ? 39 : i
}
export function skyLinks(p: Profile) {
  const m = weekly(),
    ready = p.sky.xp >= (nextTier(p) + 1) * tierXP && p.sky.claimed.length < 40
  return (
    control(
      'road',
      icon('star', 19) + '<b>' + word('road') + '</b>' + (ready ? '<i></i>' : ''),
      word('road'),
      'sky-key',
    ) + control('weekly', eventMedal(m, 44), word('weekly') + ' · ' + skyEvents[m][lng], 'sky-key sky-week')
  )
}
export function eventDetail(p: Profile, m: Mutation) {
  const id = mutations.indexOf(m)
  return (
    '<div class="omen-print">' +
    eventMedal(m, 108) +
    '</div><div class="omen-rule">' +
    strip(
      [
        'fire drop leaf metal → +2 mult',
        'coin ×2 shop +2',
        'rock +2 sand +2',
        'cell → leaf',
        'cell +2 chain 2',
        'column +12 flask',
        'clock 4 → +2 mult',
        'sand ≤4 → ×1.4 mult',
      ][id],
    ) +
    '</div><p>' +
    skyEvents[m][lng + 2] +
    '</p><div class="sky-bonus">' +
    icon('star') +
    ' ×2 · ' +
    word('starlight') +
    '</div><p>' +
    word('sealHelp') +
    '</p>' +
    '<div class="stamp-strip">' +
    mutations
      .map((v, n) =>
        control(
          'stamp',
          eventMedal(v, 34),
          skyEvents[v][lng],
          p.sky.stamps.includes(n) ? 'minted' : 'unminted',
          n,
        ),
      )
      .join('') +
    '</div><small>' +
    word('weekHelp') +
    '</small>'
  )
}
export function liveBadge(r: import('../core/model').Run) {
  const m = r.mutation
  if (!m) return ''
  const current =
    m === 'aurora'
      ? icon(['fire', 'drop', 'leaf', 'metal'][r.turn % 4], 15)
      : m === 'tide'
        ? String(4 - (r.turn % 4))
        : m === 'comet' && r.steps <= 4
          ? '×1.4'
          : ''
  return control('runWeek', eventMedal(m, 30) + current, skyEvents[m][lng], 'run-week')
}
export function starPath(p: Profile, focus: number, received: boolean) {
  const s = p.sky,
    { plate, rewards } = edition(s.season),
    r = rewards[focus]
  const state = (i: number) =>
    s.claimed.includes(i) ? 'claimed' : s.xp >= (i + 1) * tierXP ? 'ready' : 'locked'
  const stage = state(focus),
    name = rewardName(r, plate)
  const nodes = rewards
    .map((gift, i) => {
      const mode = state(i),
        y = [17, 0, 14, 35, 25, 6][i % 6]
      return (
        '<div class="sky-stop" style="--rise:' +
        y +
        'px">' +
        control(
          'starFocus',
          giftArt(gift, 53) +
            '<b>' +
            String(i + 1).padStart(2, '0') +
            '</b><i>' +
            icon(mode === 'claimed' ? 'check' : mode === 'ready' ? 'star' : 'lock', 12) +
            '</i>',
          word('tier', i + 1) + ' · ' + rewardName(gift, plate) + ' · ' + word(mode),
          'star-node ' + mode + (focus === i ? ' focus' : ''),
          i,
        ) +
        '</div>'
      )
    })
    .join('')
  const route = rewards
    .map((_, i) => (i ? 'L' : 'M') + (44 + 80 * i) + ' ' + (32 + [17, 0, 14, 35, 25, 6][i % 6]))
    .join(' ')
  return (
    bar(word('road'), 'home', ib('starHelp', 'book', tr('details'))) +
    '<main class="star-almanac"><div class="season-line"><span>' +
    word('season', s.season + 1) +
    '</span><span>' +
    icon('clock', 14) +
    word('days', seasonDate().daysLeft) +
    '</span></div>' +
    '<div class="season-chart">' +
    skyChart(plate) +
    '<h1>' +
    seasonNames[plate][lng] +
    '</h1></div>' +
    '<div class="star-meter">' +
    icon('star', 18) +
    '<progress value="' +
    s.xp +
    '" max="' +
    rewards.length * tierXP +
    '"></progress><b>' +
    fmt(s.xp) +
    '</b></div>' +
    '<section class="sky-window" aria-label="' +
    word('road') +
    '"><div class="sky-track"><svg aria-hidden="true" viewBox="0 0 3200 125"><path d="' +
    route +
    '" fill="none" stroke="#b99d6f" stroke-width="1.4" stroke-dasharray="4 3"/></svg>' +
    nodes +
    '</div></section>' +
    '<div class="star-inspect ' +
    (received ? 'received' : '') +
    '"><div class="gift-halo">' +
    giftArt(r, 98) +
    '</div><div><small>' +
    word('tier', focus + 1) +
    '</small><h2>' +
    name +
    '</h2><span>' +
    icon('star', 16) +
    ' ' +
    fmt(Math.min(s.xp, (focus + 1) * tierXP)) +
    ' / ' +
    fmt((focus + 1) * tierXP) +
    '</span></div></div></main>' +
    '<footer class="star-actions">' +
    control('starPrev', icon('back'), tr('prevCard'), 'iconbtn', undefined, focus === 0) +
    control(
      'starClaim',
      icon(stage === 'ready' ? 'star' : stage === 'claimed' ? 'check' : 'lock') + word(stage),
      word(stage),
      'primary',
      focus,
      stage !== 'ready',
    ) +
    control('starNext', icon('next'), tr('nextCard'), 'iconbtn', undefined, focus === rewards.length - 1) +
    '</footer>'
  )
}
const groups = ['gem', 'grid', 'pot', 'award']
const previewSample = [0, -1, 1, 1, -1, -1, 0, 2, -1, 1, -1, 3, 0, 2, 2, 3, 3, -1, -1, -1, 2, 3, 1, -1]
function studioPreview(p: Profile, id: number) {
  const wear = equipped(p),
    group = sectionOf(id)
  wear[group] = id - starts[group]
  const [material, board, pot, frame] = wear,
    [bg, fill, edge] = boardInks[board]
  const squares = previewSample
    .map(
      (e, i) =>
        '<g transform="translate(' +
        (i % 6) * 16 +
        ' ' +
        Math.floor(i / 6) * 16 +
        ')"><rect width="15" height="15" rx="1.8" fill="' +
        fill +
        '" stroke="' +
        edge +
        '" stroke-width=".7"/>' +
        (e < 0
          ? '<path transform="scale(.15)" d="' +
            boardEtch[board] +
            '" fill="none" stroke="' +
            edge +
            '" stroke-width="4"/>'
          : tileSvg(
              { id: 0, shape: 0, element: e as 0 | 1 | 2 | 3, spin: 0 },
              false,
              p.settings.marks,
              material,
            ).replace('<svg class="tile-art" ', '<svg width="16" height="16" ')) +
        '</g>',
    )
    .join('')
  return (
    '<div class="fitting-room"><div class="fitting-portrait">' +
    figure(p.preferredHero ?? 0, 64) +
    frameArt(frame, 78) +
    '</div>' +
    '<svg class="fitting-board" viewBox="-4 -4 104 72" aria-hidden="true"><rect x="-4" y="-4" width="104" height="72" rx="3" fill="' +
    bg +
    '" stroke="' +
    edge +
    '"/>' +
    squares +
    '</svg>' +
    '<div class="fitting-pot">' +
    potArt(pot, 82) +
    '</div></div>'
  )
}
export function cabinet(p: Profile, id: number) {
  const group = sectionOf(id),
    known = hasLook(p, id),
    via = source(id, p.sky.season),
    wearing = equipped(p)[group] + starts[group] === id
  const info = known
    ? word(wearing ? 'equipped' : 'owned')
    : via.kind === 'star'
      ? word('tier', via.value)
      : via.kind === 'award'
        ? set('achievement', via.value)
        : fmt(via.value)
  const action = known
    ? word(wearing ? 'equipped' : 'equip')
    : via.kind === 'gemdust'
      ? tr('buy')
      : word('details')
  const tabs = sections
    .map((k, i) =>
      control(
        'lookGroup',
        icon(groups[i], 19) + (i === group ? '<b>' + word(k) + '</b>' : ''),
        word(k),
        'cab-tab ' + (group === i ? 'active' : ''),
        i,
      ),
    )
    .join('')
  const cells = Array.from({ length: starts[group + 1] - starts[group] }, (_, n) => {
    const key = starts[group] + n,
      own = hasLook(p, key),
      worn = equipped(p)[group] === n
    return control(
      'lookFocus',
      '<span class="look-sample ' +
        (own ? '' : 'shadow-print') +
        '">' +
        lookArt(key, 62) +
        '</span><i>' +
        icon(worn ? 'check' : own ? 'gem' : source(key, p.sky.season).kind, 13) +
        '</i>',
      lookNames[key][lng] + ' · ' + (own ? word('owned') : word('preview')),
      'look-tile ' + (id === key ? 'active' : ''),
      key,
    )
  }).join('')
  return (
    bar(tr('looks'), 'back', labelled(icon('gemdust', 18) + fmt(p.sand), tr('sand'), 'counter')) +
    '<main class="atelier"><nav class="cab-tabs">' +
    tabs +
    '</nav>' +
    studioPreview(p, id) +
    '<div class="specimen-label"><h1>' +
    lookNames[id][lng] +
    '</h1><small>' +
    icon(known ? 'check' : via.kind, 15) +
    info +
    '</small></div>' +
    '<div class="look-wall">' +
    cells +
    '</div></main><footer class="cab-foot">' +
    control('titles', icon('award', 19), word('title'), 'iconbtn') +
    control(
      'wearLook',
      icon(known ? 'check' : via.kind) + action,
      action,
      'primary',
      id,
      wearing || (!known && via.kind === 'gemdust' && p.sand < via.value),
    ) +
    '</footer>'
  )
}
export function titleShelf(p: Profile) {
  return p.sky.titles.length
    ? p.sky.titles
        .map((id) =>
          control(
            'wearTitle',
            giftArt({ kind: 'title', value: id % 4 }, 42) +
              titleName(id) +
              (p.sky.title === id ? icon('check', 16) : ''),
            titleName(id),
            'title-chip',
            id,
          ),
        )
        .join('')
    : giftArt({ kind: 'title', value: 0 }, 68) + ' ' + word('road') + ' · ' + word('tier', 10)
}
