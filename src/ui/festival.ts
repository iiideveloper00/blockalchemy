import { dailyTasks, phaseAt, type Schedule, type Task } from '../core/events/festival'
import type { Profile } from '../core/profile'
import { icon } from '../render/icons'
import { asset, programFor, published, wordsFor } from './eventCatalog'
import { festivalClock, fw, tokenArt } from './eventHome'
import { control, esc, iconControl, labelled } from './controls'
import { word } from './skyBadges'
import { bar, fmt, lng } from './common'
import './festival.css'

export type FestivalTab = 'overview' | 'shop' | 'map'
function taskLabel(e: Schedule, task: Task, count: number, paid: boolean) {
  return fw(task.metric) + ' · ' + fw('progress') + ' ' + Math.min(count,task.goal) + ' / ' + task.goal +
    ' · ' + fw('reward') + ' ' + task.reward + ' ' + wordsFor(e).currency[lng] + (paid ? ' · ' + fw('paid') : '')
}
export function taskDetail(e: Schedule, p: Profile, daily: boolean, index: number, now: number) {
  const ledger = p.festivals[e.id], program = programFor(e)
  if (!ledger || phaseAt(e,now) !== 'active') return
  const task = (daily ? dailyTasks(e,program,ledger.day) : program.milestones)[index]
  if (!task) return
  const count = (daily ? ledger.today : ledger.total)[task.metric]
  return { title: fw(daily ? 'daily' : 'milestones'), body: '<p>' + taskLabel(e,task,count,(daily ? ledger.dailyPaid : ledger.paid).includes(index)) + '</p><p>' + wordsFor(e).rule[lng] + '</p>' }
}
export function festivalPage(e: Schedule, p: Profile, tab: FestivalTab, now: number) {
  const words = wordsFor(e), program = programFor(e), ledger = p.festivals[e.id]
  const active = phaseAt(e, now) === 'active' && ledger?.converted === undefined
  const name = words.name[lng], currency = words.currency[lng]
  const owns = (id: number) => ledger?.owned.includes(id) ?? false
  const token = tokenArt(e)
  const money = '<span class="feast-wallet" title="' + currency + '">' + token + fmt(ledger?.tokens ?? 0) + '</span>'
  const rate = fw('rate').replace('{n}',String(e.perDust))
  const exchange = (label: string) => labelled(token + e.perDust + icon('arrow',16) + icon('gemdust',16) + '1', label, 'feast-exchange')
  const hero = '<div class="feast-poster"><img src="' + asset(e,e.banner) + '" alt="">' +
    (active ? '<span class="feast-clock">' + icon('clock',16) + festivalClock(e,now) + '</span>' +
      iconControl('feastRule','book',words.rule[lng],'feast-rule') :
      labelled(icon('moon',22), fw('ended'), 'feast-clock')) + '</div>'
  const sections: [FestivalTab, string, string][] = [['overview','journal',fw('overview')], ['shop','bag',fw('shop')], ['map','compass',words.chapter[lng]]]
  const nav = '<nav class="feast-tabs">' + sections.filter(([k]) => active || k !== 'map').map(([k,mark,label]) =>
    '<button data-hold-label data-act="feast-' + k + '" aria-label="' + esc(label) + '" title="' + esc(label) + '" aria-pressed="' + (tab === k) + '">' + icon(mark,22) + '</button>').join('') + '</nav>'
  function tasks(title: string, list: Task[], daily: boolean) {
    if (!ledger) return ''
    const progress = daily ? ledger.today : ledger.total, paid = daily ? ledger.dailyPaid : ledger.paid
    const path = !daily && e.routeArt ? ' style="--route-art:url(' + asset(e,e.routeArt) + ')"' : ''
    return '<section class="feast-tasks"><h2>' + title + '<small>' + paid.length + ' / ' + list.length + '</small></h2>' +
      '<div class="' + (daily ? 'feast-commissions' : 'feast-route') + '"' + path + '>' + list.map((t,i) => {
        const lit = paid.includes(i), ratio = Math.min(progress[t.metric]/t.goal,1)
        const ring = '<svg class="task-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle cx="24" cy="24" r="21" pathLength="100" stroke-dasharray="' + ratio*100 + ' 100" transform="rotate(-90 24 24)"/></svg>'
        const face = t.metric === 'drops' ? token : icon(({placed:'cell',lines:'lines',chains:'chain'})[t.metric],24)
        return control(daily ? 'feastDaily' : 'feastMilestone','<span class="task-face">' + ring + face + '</span><b>' +
          token + t.reward + '</b>',taskLabel(e,t,progress[t.metric],lit),'feast-tile' + (lit ? ' lit' : ''),i)
      }).join('') + '</div></section>'
  }
  let body: string
  if (tab === 'shop') {
    const wares = program.shop.filter(item => active || owns(item.id))
    body = '<div class="feast-note">' + (active ? exchange(rate) : labelled(icon('chest'), fw('stash'))) + '</div><div class="feast-shop">' +
      wares.map(item => {
        const owned = owns(item.id), worn = (item.kind === 'board' ? p.theme : p.sky[item.kind]) === item.id
        const label = words.items[item.id][lng], kind = word(item.kind)
        const action = worn ? fw('equipped') : owned ? fw('equip') : fw('buy')
        return '<article><img decoding="sync" width="80" height="80" alt="" src="' + asset(e,item.id) + '"><h3>' + label + '</h3>' +
          control('feastPrize', worn ? icon('check',18) : owned ? icon('wand',18) : token + item.cost + icon('bag',16),
            kind + ' · ' + label + ' · ' + action + (owned ? '' : ' ' + item.cost + ' ' + currency),
            'feast-buy label-on-hold',item.id,worn || (!owned && (ledger?.tokens ?? 0) < item.cost)) + '</article>'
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
    body = tasks(fw('daily'),dailyTasks(e,program,ledger.day),true) + tasks(fw('milestones'),program.milestones,false)
  } else {
    body = '<section class="feast-farewell">' + labelled(icon('moon',38), fw('ended')) +
      '<strong>' + labelled(icon('gemdust',25) + ' +' + fmt(ledger?.converted ?? 0),
        fw('exchange') + ' · ' + fmt(ledger?.converted ?? 0)) + '</strong>' + exchange(rate) + '</section>'
  }
  const other = published(now).filter(s=>s.id!==e.id)
  return bar(name,'home',active ? money : icon('moon')) + '<main class="feast" style="--accent:' + e.accent + '">' + hero + nav + body +
    (other.length ? '<nav class="feast-archive" aria-label="' + esc(fw('archive')) + '">' +
      other.map(s=>control('festival','<img src="' + asset(s,s.banner) + '" alt="" width="72" height="44">',wordsFor(s).name[lng],'pill label-on-hold',s.id)).join('') + '</nav>' : '') + '</main>'
}
