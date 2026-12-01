import { achievementRules, codexTotals, missionGoals, type Save } from '../core/profile'
import { bossText, enchantText, heroText, relicText } from '../i18n/catalog'
import { collectionTitles } from '../i18n/atlas'
import { statKeys } from '../i18n/ui'
import { icon } from '../render/art'
import { heroArt, keeperArt, relicArt } from '../render/portraits'
import { specimen } from '../render/specimens'
import { brass, dial, group, metal, oval, path, stone, svg } from '../render/engraving'
import { bar, btn, fmt, lng, set, tr, txt, type Screen } from './views'
import { control, labelled, rarityName, rim } from './illustrations'

export const shelves = [relicText, enchantText, bossText, heroText]
export const codexArt = (tab: number, id: number, size: number) =>
  [relicArt, (i: number, n: number) => specimen('enchant', i, n), keeperArt, heroArt][tab](id, size)
const statIcons = [
  'play',
  'award',
  'compass',
  'flask',
  'fire',
  'lines',
  'cell',
  'coin',
  'star',
  'pot',
  'shop',
  'lines',
  'flask',
]
export function awardArt(i: number) {
  const [key] = achievementRules[i]
  const peers = achievementRules.slice(0, i + 1).filter(([k]) => k === key).length
  const face =
    i % 3 === 0
      ? path('M7 13 32 4l25 9-4 24-21 16-21-16Z', '#536a73', brass, 1.4)
      : i % 3 === 1
        ? oval(32, 28, 23, 23, '#506b64', brass, 1.4)
        : path('m32 3 23 13v24L32 54 9 40V16Z', '#645970', brass, 1.4)
  const tails = path('m18 36-4 24 12-6 5 7 3-23m0 0 5 23 5-8 9 4-6-23Z', '#83565a', brass)
  return svg(
    '0 0 64 64',
    tails +
      face +
      dial(32, 28, 17) +
      group('translate(22 18)', icon(statIcons[statKeys.indexOf(key)], 20)) +
      Array.from({ length: peers }, (_, j) => stone(32 + (j - (peers - 1) / 2) * 6, 45, 3, 2)).join(''),
    60,
  )
}
function swatch(i: number) {
  const bg = ['#273440', '#28423d', '#463348'][i],
    tint = [1, 0, 3][i]
  const squares = Array.from({ length: 25 }, (_, j) => {
    const x = 16 + (j % 5) * 11,
      y = 14 + Math.floor(j / 5) * 11
    return (
      path(`M${x} ${y}h9v9h-9Z`, bg, '#a0aba077', 0.7) +
      ([2, 7, 11, 12, 15, 16, 17, 22].includes(j) ? stone(x + 4.5, y + 4.5, 4.7, tint) : '')
    )
  }).join('')
  const frames = [
    path('M4 68V29L42 5l38 24v39L42 80Z', bg, brass) + path('m6 29 36-21 35 21', 'none', metal, 2),
    path('M5 66V37Q8 12 41 2q34 10 38 36v29l-13 10H18Z', bg, brass) +
      path('m9 56 6 6-4-17 6 5m51 14 6-13-5 4 3-11', 'none', brass, 1.6),
    path(
      'm42 1 10 13 19-4-1 19 13 12-12 12 1 20-20-3-10 13-12-14-21 3 3-20L0 41l14-12-2-19 20 4Z',
      bg,
      brass,
    ),
  ]
  return svg('0 0 84 84', frames[i] + dial(42, 42, 34) + squares, 82)
}
const missionArt = (i: number) =>
  svg(
    '0 0 80 80',
    path(
      [
        'M13 12h54v44L39 75 13 55Z',
        'M40 3 70 27l-5 29-25 19-25-19-5-29Z',
        'M10 70V28l8-7 3-15 13 9 7-13 8 13 12-7 1 14 9 5v43Z',
      ][i],
      '#685745',
      metal,
      1.8,
    ) +
      path('M20 11h40v42L40 67 20 53Z', ['#375a63', '#644c64', '#715947'][i], brass, 0.7) +
      dial(40, 35, 18) +
      group('translate(28 23)', icon(['lines', 'target', 'compass'][i], 24)) +
      stone(40, 59, 3, 2),
    74,
  )
export const pageSize = 12
export function walls(screen: Screen, s: Save, tab: number, page: number) {
  const p = s.profile,
    codex = screen === 'codex',
    awards = screen === 'awards',
    tasks = screen === 'tasks'
  const count = codex ? shelves[tab].length : awards ? achievementRules.length : 3
  const pages = Math.ceil(count / pageSize)
  const wallet = labelled(icon('gemdust') + ' ' + fmt(p.sand), tr('sand') + ' ' + p.sand, 'counter')
  let header = '',
    cells = ''
  if (codex) {
    const total = Math.floor((100 * p.seen.flat().length) / codexTotals.reduce((a, b) => a + b, 0))
    header =
      '<div class="shelf-tabs">' +
      (['relic', 'enchant', 'boss', 'hero'] as const)
        .map((k, i) =>
          control(
            'tab',
            icon(['gem', 'wand', 'citadel', 'flask'][i], 21) + (i === tab ? '<b>' + tr(k) + '</b>' : ''),
            tr(k),
            'tab-key ' + (i === tab ? 'active' : ''),
            i,
          ),
        )
        .join('') +
      '</div>' +
      '<div class="shelf-status">' +
      labelled(icon('journal', 18) + ' ' + total + '%', tr('collection')) +
      control(
        'codexPrize',
        icon('award', 18) +
          ' ' +
          p.seen[tab].length +
          ' / ' +
          count +
          ' · ' +
          Math.floor((100 * p.seen[tab].length) / count) +
          '%',
        tr('progressInfo'),
        'plain-key',
      ) +
      '</div>'
  } else if (awards)
    header =
      '<div class="shelf-status">' +
      labelled(icon('award') + ' ' + p.achievements.length + ' / ' + count, tr('progress')) +
      '</div>'
  else if (tasks)
    header =
      '<div class="shelf-status">' + labelled(icon('moon') + ' ' + p.daily.day, tr('tasks')) + '</div>'
  const goals = missionGoals(p.daily.day)
  for (let i = page * pageSize; i < Math.min(count, (page + 1) * pageSize); i++) {
    const known = codex
      ? p.seen[tab].includes(i)
      : awards
        ? p.achievements.includes(i)
        : tasks || p.themes.includes(i)
    const art = codex ? codexArt(tab, i, 66) : awards ? awardArt(i) : tasks ? missionArt(i) : swatch(i)
    const label = codex
      ? known
        ? txt(shelves[tab][i])
        : tr('unknown')
      : awards
        ? set('achievement', i)
        : tasks
          ? set('mission', i).replace('{n}', fmt(goals[i]))
          : set('theme', i)
    const status = tasks
      ? p.daily.claimed[i]
        ? 'check'
        : p.daily.progress[i] >= goals[i]
          ? 'gemdust'
          : ''
      : screen === 'looks' && i === p.theme
        ? 'check'
        : !known
          ? 'lock'
          : ''
    const progress = tasks
      ? Math.min(goals[i], p.daily.progress[i]) + ' / ' + goals[i]
      : screen === 'looks' && !known
        ? icon('gemdust', 14) + ' ' + i * 10
        : ''
    cells += control(
      codex ? 'codexInfo' : awards ? 'awardInfo' : tasks ? 'missionInfo' : 'lookInfo',
      '<span class="cabinet-art ' +
        (known ? '' : 'silhouette') +
        '">' +
        art +
        '</span>' +
        (status ? '<i>' + icon(status, 14) + '</i>' : '') +
        (progress ? '<small>' + progress + '</small>' : ''),
      label + (known && codex && tab === 0 ? ' · ' + rarityName(i) : ''),
      'cabinet-tile' + (known && codex && tab === 0 ? rim(i) : ''),
      i,
    )
  }
  return (
    bar(
      tr(codex ? 'codex' : awards ? 'awards' : tasks ? 'tasks' : 'looks'),
      'back',
      tasks || screen === 'looks' ? wallet : '',
    ) +
    '<main class="cabinet">' +
    header +
    '<div class="specimen-wall ' +
    (count === 3 ? 'triptych' : '') +
    '">' +
    cells +
    '</div></main>' +
    (pages > 1
      ? '<footer class="page-turn">' +
        control('wallPage', icon('back'), tr('prevCard'), 'iconbtn', page - 1, page === 0) +
        '<b>' +
        String(page + 1).padStart(2, '0') +
        ' / ' +
        String(pages).padStart(2, '0') +
        '</b>' +
        control('wallPage', icon('next'), tr('nextCard'), 'iconbtn', page + 1, page >= pages - 1) +
        '</footer>'
      : '')
  )
}
export function wallDetail(screen: Screen, s: Save, tab: number, i: number) {
  const p = s.profile
  if (screen === 'codex') {
    const known = p.seen[tab].includes(i),
      e = shelves[tab][i]
    return {
      title: known ? txt(e) : tr('unknown'),
      art: codexArt(tab, i, 108),
      known,
      body: known ? txt(e, true) : tr('unknown') + ' · ' + String(i + 1).padStart(2, '0'),
      actions: '',
    }
  }
  if (screen === 'awards') {
    const [k, goal] = achievementRules[i],
      bonus = [6, 11, 17, 22].indexOf(i)
    return {
      title: set('achievement', i),
      art: awardArt(i),
      known: p.achievements.includes(i),
      body:
        set('stats', statKeys.indexOf(k)) +
        ' · ' +
        fmt(Math.min(goal, p.stats[k])) +
        ' / ' +
        fmt(goal) +
        (bonus < 0 ? '' : ' · ' + txt(relicText[38 + bonus])),
      actions: '',
    }
  }
  if (screen === 'tasks') {
    const goal = missionGoals(p.daily.day)[i],
      complete = p.daily.progress[i] >= goal
    return {
      title: tr('tasks'),
      art: missionArt(i),
      known: true,
      body:
        set('mission', i).replace('{n}', fmt(goal)) +
        ' · ' +
        Math.min(goal, p.daily.progress[i]) +
        ' / ' +
        goal,
      actions: btn(
        'claim',
        tr(p.daily.claimed[i] ? 'claimed' : 'claim') + ' ' + icon('gemdust') + ' 5',
        'primary',
        i,
        !complete || p.daily.claimed[i],
      ),
    }
  }
  const known = p.themes.includes(i)
  return {
    title: set('theme', i),
    art: swatch(i),
    known: true,
    body: tr('theme') + ' · ' + set('theme', i),
    actions: btn(
      'theme',
      p.theme === i
        ? tr('active')
        : known
          ? tr('use')
          : tr('obtain') + ' ' + icon('gemdust') + ' ' + i * 10,
      'primary',
      i,
      p.theme === i || (!known && p.sand < i * 10),
    ),
  }
}
export const prizeText = (s: Save, tab: number) =>
  collectionTitles[tab][lng] + ' · ' + (s.profile.titles.includes(tab) ? tr('claimed') : tr('codexGift'))
