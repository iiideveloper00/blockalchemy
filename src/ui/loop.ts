import { nextGoals } from '../core/loop'
import { achievementRules, type Save } from '../core/profile'
import { icon } from '../render/art'
import { landmarkArt } from '../render/portraits'
import { statKeys } from '../i18n/ui'
import { chapters } from '../i18n/modes'
import { fmt, lng, set, tr } from './views'

export function departure() {
  const sparks = Array.from(
    { length: 12 },
    (_, i) => '<i style="--angle:' + (i - 5.5) * 12 + 'deg;--delay:' + (i % 4) * -0.16 + 's"></i>',
  ).join('')
  return (
    '<section class="departure"><div class="departure-seal"><div class="pot-light">' +
    sparks +
    '</div>' +
    landmarkArt('small', 154) +
    '</div><h1>' +
    tr('depart') +
    '</h1></section>'
  )
}

export function goalCards(s: Save, hero: number, trialChapter?: number) {
  const items = nextGoals(s, hero, trialChapter).map((g) => {
    let label: string, mark: string
    if (g.kind === 'mastery') {
      label = tr('xpToLevel')
        .replace('{n}', fmt(g.target - g.value))
        .replace('{lv}', String(g.id))
      mark = 'compass'
    } else if (g.kind === 'mission') {
      label = set('mission', g.id).replace('{n}', fmt(g.target))
      mark = 'list'
    } else if (g.kind === 'achievement') {
      label = set('stats', statKeys.indexOf(achievementRules[g.id][0]))
      mark = 'award'
    } else if (g.kind === 'chapter') {
      label = chapters[g.id][lng] + ' · ' + tr('starCount').replace('{n}', '30')
      mark = 'star'
    } else {
      label = tr('bestAgain')
      mark = 'target'
    }
    return (
      '<div class="goal-card">' +
      icon(mark, 21) +
      '<div><span>' +
      label +
      '</span><progress aria-label="' +
      label +
      '" max="' +
      g.target +
      '" value="' +
      g.value +
      '"></progress></div><b>' +
      fmt(g.value) +
      '/' +
      fmt(g.target) +
      '</b></div>'
    )
  })
  return '<section class="next-goals"><h2>' + tr('nextGoal') + '</h2>' + items.join('') + '</section>'
}

export function installArt(ios: boolean) {
  const step = (art: string, label: string) => '<div><i>' + art + '</i><b>' + label + '</b></div>'
  return (
    '<div class="install-art"><div class="install-device"><img src="/icon-180.png" width="68" height="68" alt="">' +
    '<i></i></div><div class="install-steps">' +
    (ios
      ? step(icon('share', 30), tr('shareStep')) +
        icon('next', 15) +
        step(icon('addHome', 30), tr('installTitle'))
      : step(icon('download', 30), tr('installAction')) +
        icon('next', 15) +
        step(icon('grid', 30), tr('installTitle'))) +
    '</div></div>'
  )
}
