import { dayKey } from './model'

const dayMs = 86_400_000
const ordinal = (day: string) => Math.floor(Date.parse(day) / dayMs)
const firstMonday = ordinal('2026-11-30')
const launch = ordinal('2026-12-02')
export const mutations = ['aurora', 'mint', 'frost', 'garden', 'cinder', 'spire', 'tide', 'comet'] as const
export type Mutation = (typeof mutations)[number]
export function weekly(day = dayKey()): Mutation {
  const week = Math.floor((ordinal(day) - firstMonday) / 7)
  return mutations[((week % mutations.length) + mutations.length) % mutations.length]
}
export function weekKey(day = dayKey()) {
  const elapsed = ordinal(day) - firstMonday
  return new Date((firstMonday + 7 * Math.floor(elapsed / 7)) * dayMs).toISOString().slice(0, 10)
}
export function seasonDate(day = dayKey()) {
  const elapsed = Math.max(0, ordinal(day) - launch)
  return { season: Math.floor(elapsed / 30), daysLeft: 30 - (elapsed % 30) }
}
