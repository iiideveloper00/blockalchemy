import { activeAt, phaseAt, type Lexicon, type Program, type Schedule } from '../core/events/festival'
import type { Attempt, Trial } from '../core/modes'

const manifests = import.meta.glob<Schedule>('../core/events/*/schedule.json', { eager: true, import: 'default' })
const lexicons = import.meta.glob<Lexicon>('../i18n/events/*.json', { eager: true, import: 'default' })
const programs = import.meta.glob<Program>('../core/events/*/program.json', { import: 'default' })
const puzzles = import.meta.glob<Trial[]>('../core/events/*/trials.json', { import: 'default' })
export const schedules = Object.values(manifests).sort((a,b) => Date.parse(b.start) - Date.parse(a.start))
export const wordsFor = (e: Schedule) => lexicons['../i18n/events/' + e.slug + '.json']
export const asset = (e: Schedule, name: string | number) => '/events/' + e.slug + '/' + name + '.svg'
export const scheduleForTrial = (id: number) => schedules.find(e => id >= e.firstTrial && id < e.firstTrial + e.trialCount)
export function canStartTrial(id: number, attempt?: Attempt | null) {
  const event = scheduleForTrial(id)
  return !event || phaseAt(event, Date.now()) === 'active' || (attempt?.id === id && !!attempt.opponent)
}
export const scheduleForLook = (id: number) => schedules.find(e => wordsFor(e).items[id])
export const markerFor = (id?: number) => id ? schedules.find(e => e.id === id)?.marker : undefined
export const currentFestival = (now = Date.now()) => activeAt(schedules, now)
export const published = (now = Date.now()) => schedules.filter(e => phaseAt(e, now) !== 'before')
const loaded = new Map<number, Program>()
export const programFor = (e: Schedule) => loaded.get(e.id)!
export const itemFor = (id: number) => {
  const e = id >= 100 && scheduleForLook(id)
  return e ? loaded.get(e.id)?.shop.find(item => item.id === id) : undefined
}
export async function loadProgram(e: Schedule) {
  if (!loaded.has(e.id)) loaded.set(e.id, await programs['../core/events/' + e.slug + '/program.json']())
}
export const loadPuzzles = (e: Schedule) => puzzles['../core/events/' + e.slug + '/trials.json']()

