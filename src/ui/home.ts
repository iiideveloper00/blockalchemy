import { archiveKey, eventBanner } from './eventHome'
import { currentFestival, asset } from './eventCatalog'
import type { Save } from '../core/profile'
import { missionGoals, loginRewards } from '../core/profile'
import { alchemists } from '../core/model'
import { heroText } from '../i18n/heroes'
import { workshop } from '../render/scenes'
import { modeMiniature } from '../render/modeMiniature'
import { icon } from '../render/icons'
import { control, emblem, gem, labelled, dailyBadge } from './controls'
import { ib, tr, txt, fmt, lng } from './common'
import { skyLinks, titleName } from './skyBadges'

export function home(s: Save, hero: number) {
  const now = Date.now(), festival = currentFestival(now)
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
    skyLinks(p) + archiveKey(now) +
    control('opponents', icon('duel') + (s.challenges.entries.some(e => e.unread) ? '<i class="unread-dot"></i>' : ''), tr('duelHistory'), 'iconbtn opponents-key') +
    (s.run ? control('new', icon('flask'), tr('newRun'), 'iconbtn') : '') +
    ib('decorateWorkshop', 'hammer', tr('decorateWorkshop')) +
    ib('settings', 'gear', tr('settings')) +
    '</header>' +
    '<main class="studio"><div class="mast"><h1>' +
    tr('title') +
    '</h1>' +
    (lng ? '' : '<div class="wordmark">' + tr('brand') + '</div>') +
    '</div>' +
    (p.sky.title >= 0 ? '<small class="worn-title">'+titleName(p.sky.title)+'</small>' : '') +
    '<div class="art-panel workshop-panel">' +
    labelled(workshop(sel, p.sky.pot, p.sky.frame, festival && asset(festival, festival.workshop), undefined,
      '<path fill="#445055" d="M211 361q-1-20 12-30l4-18 15 9 14-3 15-9 2 18q17 11 14 31-13 11-39 10-24 1-37-8Z"/>',
      true), tr('workshop') + ' · ' + txt(heroText[sel])) +
    '</div>' +
    eventBanner(now) +
    '<div class="studio-launch">' +
    control(launch, modeMiniature('adventure') + '<strong>' + tr(s.run ? 'resumeShort' : 'adventure') + '</strong>', name, 'start-card') +
    control(
      'trials',
      modeMiniature('trials') + '<b>' + tr('trialsShort') + '</b>',
      tr('trials'),
      'mode-card trial-card label-on-hold',
    ) +
    control('zen', modeMiniature('zen') + '<b>' + tr('zenShort') + '</b>', tr('zen'), 'mode-card zen-card label-on-hold') +
    control(
      'daily',
      dailyBadge(p.daily.played) + '<b>' + tr('dailyShort') + '</b>',
      tr('daily') + ' · ' + tr(p.daily.played ? 'played' : 'unplayed'),
      'mode-card daily-card label-on-hold',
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
