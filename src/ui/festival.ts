import { dailyTasks, phaseAt, type Schedule, type Task } from '../core/events/festival'
import type { Profile } from '../core/profile'
import { icon } from '../render/icons'
import { asset, programFor, published, wordsFor } from './eventCatalog'
import { countdown, fw } from './eventHome'
import { control } from './controls'
import { word } from './skyBadges'
import { bar, btn, fmt, lng } from './common'
import './festival.css'

export type FestivalTab = 'overview' | 'shop' | 'map'
const token = '<i class="rice-coin" aria-hidden="true"></i>'
export function festivalPage(e: Schedule, p: Profile, tab: FestivalTab, now: number) {
  const words = wordsFor(e), program = programFor(e), ledger = p.festivals[e.id]
  const active = phaseAt(e, now) === 'active' && ledger?.converted === undefined
  const name = words.name[lng], currency = words.currency[lng]
  const owns = (id: number) => ledger?.owned.includes(id) ?? false
  const money = '<span class="feast-wallet" title="' + currency + '">' + token + fmt(ledger?.tokens ?? 0) + '</span>'
  const hero = '<div class="feast-poster"><img src="' + asset(e,e.banner) + '" alt=""><div><small>' +
    (active ? fw('left') + ' <time data-end="' + e.id + '">' + countdown(e,now) + '</time>' : fw('archive')) +
    '</small><h1>' + (active ? name : fw('ended')) + '</h1></div></div>'
  const sections: [FestivalTab, string, string][] = [['overview', 'journal', fw('overview')], ['shop','bag',fw('shop')], ['map','compass',words.chapter[lng]]]
  const nav = '<nav class="feast-tabs">' + sections.filter(([k]) => active || k !== 'map').map(([k,mark,label]) =>
    '<button data-act="feast-' + k + '" aria-pressed="' + (tab === k) + '">' + icon(mark,18) + label + '</button>').join('') + '</nav>'
  function tasks(title: string, list: Task[], daily: boolean) {
    if (!ledger) return ''
    const progress = daily ? ledger.today : ledger.total, paid = daily ? ledger.dailyPaid : ledger.paid
    return '<section class="feast-tasks"><h2>' + title + '<small>' + paid.length + ' / ' + list.length + '</small></h2>' + list.map((t,i) =>
      '<div class="feast-task ' + (paid.includes(i) ? 'complete' : '') + '">' + icon(({placed:'cell',lines:'lines',drops:'pot',chains:'chain'})[t.metric],24) +
      '<div><b>' + fw(t.metric) + '</b><small>' + Math.min(progress[t.metric],t.goal) + ' / ' + t.goal + '</small><progress value="' + progress[t.metric] + '" max="' + t.goal + '"></progress></div><span>' +
      (paid.includes(i) ? icon('check',18) : token) + ' +' + t.reward + '</span></div>').join('') + '</section>'
  }
  let body: string
  if (tab === 'shop') {
    const wares = program.shop.filter(item => active || owns(item.id))
    body = '<p class="feast-note">' + (active ? fw('rate').replace('{n}',String(e.perDust)) : fw('stash')) + '</p><div class="feast-shop">' +
      wares.map(item => {
        const owned = owns(item.id), worn = (item.kind === 'board' ? p.theme : p.sky[item.kind]) === item.id
        const label = words.items[item.id][lng], kind = word(item.kind)
        const action = worn ? fw('equipped') : owned ? fw('equip') : fw('buy')
        return '<article><img decoding="sync" width="80" height="80" alt="" src="' + asset(e,item.id) + '"><h3>' + label + '</h3>' +
          control('feastPrize', worn ? icon('check',14) + action : owned ? action : token + item.cost + ' · ' + action,
            kind + ' · ' + label + ' · ' + action + (owned ? '' : ' ' + item.cost + ' ' + currency),
            'feast-buy',item.id,worn || (!owned && (ledger?.tokens ?? 0) < item.cost)) + '</article>'
      }).join('') + '</div>'
  } else if (active && tab === 'map') {
    const points = [[14,82],[35,75],[54,84],[78,73],[83,54],[61,50],[39,58],[19,46],[26,26],[47,29],[68,19],[84,8]]
    const stars = ledger?.stars ?? {}
    const nodes = Array.from({length:e.trialCount},(_,i) => points.length === e.trialCount ? points[i] :
      [16 + (i%4)*22, 85-Math.floor(i/4)*70/Math.max(1,Math.ceil(e.trialCount/4)-1)])
    body = '<h2 class="feast-map-title">' + words.chapter[lng] + '<small>' + icon('star',16) + Object.values(stars).reduce((a,b)=>a+b,0) + ' / ' + e.trialCount*3 + '</small></h2>' +
      '<div class="feast-map" style="--map:url(' + asset(e,e.banner) + ')"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="' +
      nodes.map(point=>point.join(',')).join(' ') + '" fill="none" stroke="#dec099" stroke-width=".6" stroke-dasharray="1 1"/></svg>' + nodes.map(([x,y],i) =>
      '<button data-act="openTrial" data-n="' + (e.firstTrial+i) + '" aria-label="' + words.chapter[lng] + ' ' + (i+1) + '" style="left:' + x + '%;top:' + y + '%"><b>' +
      (i+1) + '</b><small>' + '★'.repeat(stars[e.firstTrial+i] ?? 0) + '</small></button>').join('') + '</div>'
  } else if (active && ledger) {
    const garland = '<div class="feast-garland" role="img" aria-label="' + fw('milestones') + ' ' + ledger.paid.length + ' / ' + program.milestones.length + '">' +
      program.milestones.map((_,i) => '<i class="' + (ledger.paid.includes(i) ? 'lit' : '') + '"></i>').join('') + '</div>'
    body = garland + '<p class="feast-note">' + token + words.rule[lng] + '</p>' + tasks(fw('daily'),dailyTasks(e,program,ledger.day),true) +
      tasks(fw('milestones'),program.milestones,false)
  } else {
    body = '<section class="feast-farewell">' + icon('moon',38) + '<h2>' + name + '</h2><p>' + fw('exchange') + '</p><strong>' + icon('gemdust',25) +
      ' +' + fmt(ledger?.converted ?? 0) + '</strong><small>' + fw('rate').replace('{n}',String(e.perDust)) + '</small></section>'
  }
  const other = published(now).filter(s=>s.id!==e.id)
  return bar(name,'home',active ? money : icon('moon')) + '<main class="feast scroll" style="--accent:' + e.accent + '">' + hero + nav + body +
    (other.length ? '<nav class="feast-archive">' + other.map(s=>btn('festival',wordsFor(s).name[lng],'pill',s.id)).join('') + '</nav>' : '') + '</main>'
}

