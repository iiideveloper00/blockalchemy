import type { Run } from './model'

export type BoardKind = 'daily' | 'weekly'
// Version 1 includes catalyst fusion and the first timed submission format.
export const RANK_VERSION = 1
export const maxRankActions = 900
// These ordinals are stored in the ranked wire format.
export const enum RankOp { Node, Place, Rotate, Potion, Undo, Buy, Sell, Reroll, Gift, Camp, Event, Next, GiveUp, Fuse }
export const absentArg = 4095
export const maxRankGap = 300 // tenths of a second

export function recordRank(r: Run, op: RankOp, a = 0, b = absentArg) {
  const trace = r.ranking
  if (!trace || trace.actions.length > maxRankActions) return
  trace.actions.push(op + a * 16 + b * 65536)
}
