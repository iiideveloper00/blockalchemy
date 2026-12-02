import { maxRankActions } from './challenge'
import type { Run } from './model'

export type BoardKind = 'daily' | 'weekly'
// These ordinals are stored in the ranked wire format.
export const enum RankOp { Node, Place, Rotate, Potion, Undo, Buy, Sell, Reroll, Gift, Camp, Event, Next, GiveUp }
export const absentArg = 4095

export function recordRank(r: Run, op: RankOp, a = 0, b = absentArg) {
  const trace = r.ranking
  if (!trace || trace.actions.length > maxRankActions) return
  trace.actions.push(op + a * 16 + b * 65536)
}
