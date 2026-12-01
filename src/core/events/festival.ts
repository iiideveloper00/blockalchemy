import { dayKey, hash, type Result } from '../model'
import type { Profile } from '../profile'

export type Schedule = {
  id: number; slug: string; start: string; end: string; perDust: number
  chance: number; firstTrial: number; trialCount: number
  tokensPerCell: number
  marker: { path: string; shine: string; light: string; mid: string; shade: string }
  routeArt?: string; banner: string; workshop: string; vista: string; accent: string
}
export type EventRule = Pick<Schedule, 'id' | 'chance'>
export type Metric = 'placed' | 'lines' | 'drops' | 'chains'
export type Task = { metric: Metric; goal: number; reward: number }
export type Item = {
  id: number; kind: 'material' | 'board' | 'pot' | 'frame' | 'title'; cost: number
  etch?: string; inks?: string[]
}
export type Music = { root: number; pulse: number; phrase: number[]; bass: number[]; partial: [number, number, number]; voice: 'sine' | 'triangle' }
export type Program = { daily: Task[]; milestones: Task[]; shop: Item[]; music: Music }
export type Lexicon = { name: string[]; chapter: string[]; currency: string[]; rule: string[]; items: Record<number, string[]> }
type Counts = Record<Metric, number>
const counts = (): Counts => ({ placed: 0, lines: 0, drops: 0, chains: 0 })
export type Ledger = {
  tokens: number; day: string; today: Counts; total: Counts; dailyPaid: number[]; paid: number[]
  owned: number[]; stars: Record<number, number>; converted?: number
}
export const newLedger = (day: string): Ledger => ({
  tokens: 0, day, today: counts(), total: counts(), dailyPaid: [], paid: [], owned: [], stars: {},
})
export const phaseAt = (event: Pick<Schedule, 'start' | 'end'>, now: number) =>
  now < Date.parse(event.start) ? 'before' : now < Date.parse(event.end) ? 'active' : 'ended'
export const activeAt = <T extends Pick<Schedule, 'start' | 'end'>>(events: T[], now: number) =>
  events.find(event => phaseAt(event, now) === 'active')
// Preview only the interval between two published seasons, including after an offline return.
export function upcomingBetween(events: Schedule[], now: number) {
  if (!events.some(e => phaseAt(e,now) === 'ended') || activeAt(events,now)) return
  return events.filter(e => phaseAt(e,now) === 'before').sort((a,b) => Date.parse(a.start)-Date.parse(b.start))[0]
}
export const ruleFor = (event?: EventRule): EventRule | undefined => event && ({ id: event.id, chance: event.chance })
export function reconcile(p: Profile, event: Schedule, now: number) {
  const phase = phaseAt(event, now), day = dayKey(now)
  let ledger = p.festivals[event.id]
  if (phase === 'before') return
  if (phase === 'ended') {
    if (ledger && ledger.converted === undefined) {
      ledger.converted = Math.floor(ledger.tokens / event.perDust)
      p.sand += ledger.converted
      ledger.tokens = 0
    }
    return
  }
  ledger ??= p.festivals[event.id] = newLedger(day)
  if (ledger.converted !== undefined || day < ledger.day) return
  if (day > ledger.day) {
    ledger.day = day
    ledger.today = counts()
    ledger.dailyPaid = []
  }
  return ledger
}
export function dailyTasks(event: Schedule, program: Program, day: string) {
  const start = hash(event.slug + day) % program.daily.length
  return Array.from({ length: 3 }, (_, i) => program.daily[(start + i) % program.daily.length])
}
// Pay each crossed threshold with the committed move, so expiry never strands a completed task.
export function earn(p: Profile, event: Schedule, program: Program, res: Result, now: number) {
  const ledger = reconcile(p, event, now)
  if (!ledger) return 0
  const delta: Counts = { placed: 1, lines: res.lines.length, drops: res.drops ?? 0, chains: Number((res.dropChain ?? 0) >= 2) }
  const before = ledger.tokens
  ledger.tokens += delta.drops * event.tokensPerCell
  for (const key of Object.keys(delta) as Metric[]) {
    ledger.today[key] += delta[key]
    ledger.total[key] += delta[key]
  }
  function pay(tasks: Task[], progress: Counts, claimed: number[]) {
    tasks.forEach((task, i) => {
      if (progress[task.metric] >= task.goal && !claimed.includes(i)) {
        claimed.push(i)
        ledger!.tokens += task.reward
      }
    })
  }
  pay(dailyTasks(event, program, ledger.day), ledger.today, ledger.dailyPaid)
  pay(program.milestones, ledger.total, ledger.paid)
  return ledger.tokens - before
}
export function redeem(p: Profile, event: Schedule, item: Item, now: number) {
  const ledger = reconcile(p, event, now)
  if (!ledger || ledger.owned.includes(item.id) || ledger.tokens < item.cost) return false
  ledger.tokens -= item.cost
  ledger.owned.push(item.id)
  if (item.kind === 'title') p.sky.titles.push(item.id)
  return true
}
export function wearPrize(p: Profile, event: Schedule, item: Item) {
  if (!p.festivals[event.id]?.owned.includes(item.id)) return false
  if (item.kind === 'board') p.theme = item.id
  else p.sky[item.kind] = item.id
  return true
}

