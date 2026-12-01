import { alchemists, bosses, enchants, potions, type Run, type Tile, type Offer } from '../core/model'
import { anyMove, comboLimit, level, visible } from '../core/game'
import { relics } from '../core/relics'
import { rollCost, slots } from '../core/shop'
import { achievementRules, missionGoals, type Save } from '../core/profile'
import { bossText, enchantText, heroText, potionText, relicText, type Entry } from '../i18n/catalog'
import { strings, sets, statKeys, type Key } from '../i18n/ui'
import { icon, labArt, relicIcon, tileSvg } from '../render/art'
export type Screen =
  | 'home'
  | 'tutorial'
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
export const fmt = (n: number) => n.toLocaleString(lng ? 'en-US' : 'zh-TW', { maximumFractionDigits: 2 })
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
        s.profile.daily.day.slice(5).replace('-', ' / ') +
        '</small>' +
        icon('next', 15),
      'dailybtn',
    ) +
    (r ? btn('new', tr('newRun'), 'textbtn small') : '') +
    '</div><section class="homejournal"><h2><span></span>' +
    tr('journal') +
    '<span></span></h2><div class="navgrid">' +
    (['tasks', 'codex', 'awards', 'looks', 'stats'] as const)
      .map((k, i) =>
        btn(
          k,
          icon(['list', 'book', 'award', 'gem', 'stats'][i], 21) + '<span>' + tr(k) + '</span>',
          'navbtn',
        ),
      )
      .join('') +
    '</div></section></div><div class="footorn"><i></i>◇<i></i></div>'
  )
}
export function choose(s: Save, hero: number, heat: number) {
  return (
    bar(tr('choose')) +
    '<div class="scroll"><div class="sectionhead"><h2>' +
    tr('hero') +
    '</h2><small>' +
    s.profile.heroes.length +
    ' / 6</small></div><div class="heroes">' +
    heroText
      .map((e, i) =>
        btn(
          'hero',
          badge(['flask', 'fire', 'coin', 'moon', 'book', 'leaf'][i], i) +
            '<span><b>' +
            txt(e) +
            '</b><small>' +
            (s.profile.heroes.includes(i) ? txt(e, true) : set('unlock', i)) +
            '</small></span>' +
            icon(s.profile.heroes.includes(i) ? (hero === i ? 'check' : 'next') : 'lock', 16),
          'entry ' + (hero === i ? 'chosen' : ''),
          i,
          !s.profile.heroes.includes(i),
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
    btn('start', tr('begin') + icon('arrow'), 'primary') +
    '</footer>'
  )
}
export function intro(r: Run) {
  const bi = r.boss ? bosses.indexOf(r.boss) : -1
  return (
    bar(tr('preview'), 'home') +
    '<div class="scroll centerIntro">' +
    lead(
      bi >= 0 ? 'fire' : 'pot',
      set('stages', r.round % 3),
      floor(r) + '　·　' + tr('stage').replace('{n}', String((r.round % 3) + 1)),
    ) +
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
export function game(s: Save, r: Run, tutorial: boolean, targeting: string) {
  const p = s.profile,
    progress = Math.min(100, (100 * r.score) / r.target),
    isBlocked = !anyMove(r)
  const relicButtons = Array.from({ length: slots(r) }, (_, i) => {
    const it = r.relics[i]
    return (
      '<button class="slot ' +
      (it ? 'filled' : '') +
      '" data-act="relic" data-n="' +
      i +
      '" ' +
      (it ? 'data-relic="' + it.id + '"' : '') +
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
          ['rotate', 'wand', 'flask', 'sun', 'sand', 'leaf'][potions.indexOf(it)],
          txt(potionText[potions.indexOf(it)]),
          i,
        )
      : '<button class="slot" data-act="potion" data-n="' +
          i +
          '" aria-label="' +
          tr('emptySlot') +
          '">·</button>'
  }).join('')
  return (
    '<header class="gamebar">' +
    (tutorial ? ib('skip', 'back', tr('skip')) : ib('pause', 'pause', tr('pause'))) +
    '<div><small>' +
    (tutorial ? tr('tutorial') : floor(r)) +
    '</small><b>' +
    (tutorial
      ? tr('recipe')
      : set('stages', r.round % 3) + (r.boss ? ' · ' + txt(bossText[bosses.indexOf(r.boss)]) : '')) +
    '</b></div>' +
    (tutorial ? '<i></i>' : btn('bag', icon('bag', 19) + fmt(r.gold) + icon('coin', 13), 'gold')) +
    '</header>' +
    (tutorial
      ? '<div class="tutnote">' + icon('hand') + tr('lesson1') + '</div>'
      : '<section class="hud"><div class="scorerow"><span>' +
        tr('score') +
        '</span><strong id="score">' +
        fmt(r.score) +
        '</strong><small>/ ' +
        fmt(r.target) +
        '</small></div><div class="track"><i style="width:' +
        progress +
        '%"></i></div><div class="hstats"><span>' +
        icon('clock', 15) +
        tr('moves') +
        ' <b>' +
        r.steps +
        '</b></span><span>' +
        icon('fire', 15) +
        tr('combo') +
        ' <b>' +
        r.combo +
        '</b><small> · ' +
        Math.max(0, comboLimit(r) - r.misses) +
        ' ' +
        tr('break') +
        '</small></span></div></section>') +
    '<div class="boardspace"><div class="boardframe"><canvas id="board" aria-label="' +
    tr('board') +
    '"></canvas><div id="estimate"></div><div id="equation" aria-live="polite"></div></div></div>' +
    '<div class="gamebottom"><div class="sectionhead compact"><h2>' +
    icon('grid', 14) +
    tr('tray') +
    '</h2><small id="hint">' +
    (tutorial ? '' : targeting || tr('miniTip')) +
    '</small></div><div class="tray">' +
    r.tray
      .map(
        (t, i) =>
          '<button class="piece ' +
          (t ? '' : 'empty') +
          '" data-tile="' +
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
    (tutorial
      ? btn('skip', tr('skip'), 'textbtn')
      : '<div class="inventory"><div><label>' +
        tr('relic') +
        '</label><div class="slots">' +
        relicButtons +
        '</div></div><div><label>' +
        tr('item') +
        '</label><div class="slots potions">' +
        potButtons +
        '</div></div></div>') +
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
    tr('cleared') +
    '</b><small>' +
    floor(r) +
    ' · ' +
    set('stages', r.round % 3) +
    '</small></div><strong>+' +
    r.reward +
    ' ' +
    icon('coin', 14) +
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
    btn('next', tr('next') + icon('arrow'), 'primary') +
    '</footer>'
  )
}
export function result(s: Save, r: Run) {
  const won = r.phase === 'won'
  return (
    bar(tr('record'), 'finish') +
    '<div class="scroll">' +
    lead(
      won ? 'award' : 'pot',
      tr(won ? 'win' : 'lost'),
      won
        ? floor(r)
        : tr(r.endReason === 'full' ? 'defeatFull' : 'defeatSteps') +
            ' · ' +
            tr('short').replace('{n}', fmt(Math.max(0, r.target - r.score))),
    ) +
    '<div class="panel">' +
    row(tr('stageOf'), floor(r) + ' · ' + set('stages', r.round % 3)) +
    row(tr('best'), fmt(r.best)) +
    row(tr('total'), fmt(r.total)) +
    row(tr('sand'), '+' + s.sandEarned) +
    (r.daily ? row(tr('dailyBest'), fmt(s.profile.daily.best)) : '') +
    '</div>' +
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
    (r.daily ? btn('share', icon('share') + tr('share'), 'btn') : '') +
    (r.items.includes('sand') && s.undo && !r.boss && !won ? btn('undo', tr('undo'), 'btn') : '') +
    btn(won ? 'endless' : 'retry', tr(won ? 'endless' : 'retry') + icon('arrow'), 'primary') +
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
      '</small></div>' +
      data
        .map((e, i) => {
          const known = p.seen[tab].includes(i)
          return (
            '<div class="entry ' +
            (known ? '' : 'muted') +
            '">' +
            badge(known ? (tab === 0 ? relicIcon(i) : ['star', 'wand', 'fire', 'flask'][tab]) : 'lock', i) +
            '<span><b>' +
            (known ? txt(e) : tr('unknown')) +
            '</b><small>' +
            (known ? txt(e, true) : '№ ' + num(i + 1)) +
            '</small></span></div>'
          )
        })
        .join('')
  }
  return bar(tr(screen as Key)) + '<div class="scroll">' + content + '</div>'
}
export function pouch(r: Run, action = '', marks = true) {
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
