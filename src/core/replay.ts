import { alchemists, enchants, growthAt, type Gem, type Result, type Run } from './model'

/** Each cell uses one code unit. Zero is empty, the other values encode element and enchantment. */
export const gemCode = (element: number, enchant?: Gem['enchant']) =>
  1 + element + 5 * (enchant ? enchants.indexOf(enchant) + 1 : 0)
const growthStride = 1 + 5 * (enchants.length + 1)
export const packBoard = (board: Run['board'], turn?: number) =>
  String.fromCharCode(...board.map((g) => 48 + (g ? gemCode(g.element, g.enchant) +
    (turn === undefined ? 0 : growthStride * growthAt(g, turn)) : 0)))
export const growthOf = (code: number) => Math.floor(code / growthStride)

export type BoardEvent = {
  blast?: number
  at: number
  before: string
  after: string
  tile: number
  drop: number[]
  removed: number[]
  score: number
}
export type Highlight = {
  hero?: number
  round: number
  at: number
  focus: number
  events: BoardEvent[]
  legend: boolean
  chips: number
  mult: number
  triggers: number[]
  combo: number
}
export type ReplayLog = {
  round: number
  recent: BoardEvent[]
  best?: Highlight
  legend?: Highlight
  earlier?: Highlight[]
  shownRound?: number
}
const windowMs = 4000
const maxSide = 16
export const legendary = (score: number, target: number) => score >= 50000 || score >= target * 1.5
export const comboTier = (combo: number) => Math.min(3, Math.max(0, Math.floor(combo / 5)))
export const endingTitle = 12

export function remember(r: Run, event: BoardEvent, result?: Result) {
  const log: ReplayLog = (r.replay ??= { round: r.round, recent: [] })
  const nearby =
    log.round === r.round
      ? log.recent.filter((e) => event.at >= e.at && event.at - e.at <= windowMs).slice(-maxSide)
      : []
  for (const clip of new Set([log.best, log.legend])) {
    if (
      clip &&
      clip.round === r.round &&
      event.at >= clip.at &&
      event.at - clip.at <= windowMs &&
      clip.events.length - clip.focus <= maxSide
    )
      clip.events.push(event)
  }
  const legend = !!result && legendary(result.score, r.target) && log.shownRound !== r.round
  const best = !!result && r.bestHand?.drop === result.drop
  if (result && (best || legend)) {
    const clip: Highlight = {
      hero: alchemists.indexOf(r.hero),
      at: event.at,
      round: r.round,
      focus: nearby.length,
      events: [...nearby, event],
      legend,
      chips: result.chips,
      mult: result.mult,
      triggers: [...result.triggers],
      combo: r.combo,
    }
    if (best) log.best = clip
    if (legend) {
      if (log.legend) log.earlier = [...(log.earlier ?? []), log.legend].slice(-23)
      log.legend = clip
      log.shownRound = r.round
    }
  }
  log.round = r.round
  log.recent = [...nearby, event]
}
export function boardAt(e: BoardEvent, phase: 'before' | 'landed' | 'after') {
  if (phase !== 'landed') return e[phase]
  const cells = e.before.split('')
  for (const i of e.drop) cells[i] = String.fromCharCode(48 + e.tile)
  return cells.join('')
}
export const elementOf = (tile: number) => (tile % growthStride - 1) % 5

export function highlights(r: Run) {
  const log = r.replay
  const picks = [log?.best, log?.legend, ...(log?.earlier ?? []).slice().reverse()]
  return picks.filter(
    (c, i): c is Highlight => !!c && picks.findIndex((p) => p?.at === c.at && p.round === c.round) === i,
  )
}
