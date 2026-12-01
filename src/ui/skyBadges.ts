import { scheduleForLook, wordsFor } from './eventCatalog'
import { weekly } from '../core/calendar'
import { edition, tierXP } from '../core/progression'
import type { Profile } from '../core/profile'
import { skyWords, starTitles, skyEvents } from '../i18n/progression'
import { eventMedal } from '../render/regalia'
import { icon } from '../render/icons'
import { lng } from './common'
import { control } from './controls'

export const word = (key: keyof typeof skyWords, n?: number) => skyWords[key][lng].replace('{n}', String(n))
export const titleName = (id: number) => {
  const e = id >= 100 && scheduleForLook(id)
  return e ? wordsFor(e).items[id][lng] : starTitles[id]?.[lng] ?? ''
}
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
