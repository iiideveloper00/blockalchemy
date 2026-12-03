import { weekly, weekKey } from './calendar'
import { decodeChallenge, encodeChallenge, fromResult, maxRankActions } from './challenge'
import { eventChoice } from './events'
import { activeAt, ruleFor } from './events/festival'
import { schedules } from './eventSchedules'
import { advance, anyMove, chooseNode, newRun, normalizeMist, place, restoreSand, rotate, useItem } from './game'
import { alchemists, dailyHeroes, dayKey, hash, RULES_VERSION, type Run } from './model'
import { absentArg, maxRankGap, RankOp, type BoardKind } from './ranking'
import { randomRelics } from './relics'
import { fuse } from './fusion'
import { camp, collect } from './route'
import { buy, rollShop, sell } from './shop'

const tenMinutes = 600_000
const dayMs = 86_400_000
const taiwanMidnight = (day: string) => Date.parse(day + 'T00:00:00+08:00')

export function boardKey(board: BoardKind, now = Date.now()) {
  return board === 'daily' ? dayKey(now) : weekKey(dayKey(now))
}

export function validBoardKey(board: BoardKind, key: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(taiwanMidnight(key)) &&
    dayKey(taiwanMidnight(key)) === key && (board === 'daily' || weekKey(key) === key)
}

export function acceptsSubmission(board: BoardKind, key: string, now: number) {
  const start = taiwanMidnight(boardKey(board, now))
  return key === boardKey(board, now) || (now - start < tenMinutes && key === boardKey(board, start - 1))
}

export function boardExpiry(board: BoardKind, key: string) {
  return (taiwanMidnight(key) + (board === 'daily' ? 31 : 67) * dayMs) / 1000
}

export function weeklyRun(key: string) {
  const seed = hash('weekly/' + key)
  return newRun(seed, dailyHeroes[seed % dailyHeroes.length], 0, '', randomRelics, false, weekly(key))
}
export function dailyRankRun(key: string) {
  return newRun(0, undefined, 0, key, undefined, false, weekly(key), ruleFor(activeAt(schedules, taiwanMidnight(key))))
}

export function rankToken(r: Run) {
  if (!r.ranking || r.endless || r.opponent || !r.ranking.actions.length ||
      r.ranking.actions.length > maxRankActions || !['won', 'lost'].includes(r.phase)) return
  return encodeChallenge({ ...fromResult(r, 'Rank', 0), actions: r.ranking.actions })
}

export function rankPace(token: string, gaps: unknown) {
  try {
    const actions = decodeChallenge(token).actions
    if (!actions?.length || !Array.isArray(gaps) || gaps.length !== actions.length ||
        gaps.some(gap => !Number.isInteger(gap) || gap < 0 || gap > maxRankGap)) return false
    const placements = gaps.filter((_, i) => actions[i] % 16 === RankOp.Place).sort((a, b) => a - b)
    const middle = Math.floor(placements.length / 2)
    const median = (placements[middle] + placements[Math.floor((placements.length - 1) / 2)]) / 2
    return median >= 2 && gaps.reduce((sum, gap) => sum + gap, 0) >= Math.max(15, placements.length)
  } catch { return false }
}

export function giveUpRank(r: Run) {
  if (r.phase !== 'play' || anyMove(r)) return false
  r.phase = 'lost'
  r.endReason = 'full'
  return true
}

/** The deadline is checked between bounded core operations and again before accepting a result. */
export function verifyRank(board: BoardKind, key: string, token: string, clock = () => performance.now()) {
  const deadline = clock() + 200
  const checkpoint = () => { if (clock() >= deadline) throw Error('Replay deadline') }
  try {
    const c = decodeChallenge(token)
    let r = board === 'daily' ? dailyRankRun(key) : weeklyRun(key)
    if (!c.actions?.length || c.version !== RULES_VERSION || c.trial !== undefined || c.reply !== undefined ||
        c.name !== 'Rank' || c.frame !== 0 || c.firstRun || r.seed !== c.seed || r.daily !== c.daily ||
        c.hero !== alchemists.indexOf(r.hero) || c.heat !== r.heat || c.mutation !== r.mutation ||
        c.festival?.id !== r.festival?.id || c.festival?.chance !== r.festival?.chance ||
        r.pool.length !== c.pool.length || r.pool.some((id, i) => id !== c.pool[i])) return
    let undo: Run | null = null
    for (const action of c.actions) {
      checkpoint()
      const op = action % 16, a = (action >>> 4) & 4095, b = action >>> 16
      const other = b === absentArg ? undefined : b
      if (r.phase === 'intro') r.phase = 'play'
      // A losing hand may be undone. No further play is allowed after a win.
      if (r.phase === 'won' || (r.phase === 'lost' && op !== RankOp.Undo)) return
      switch (op) {
        case RankOp.Node:
          if (!chooseNode(r, a)) return
          undo = null
          break
        case RankOp.Place:
          if (r.items.includes('sand')) undo = structuredClone(r)
          else undo = null
          if (!place(r, a >> 6, a & 7, (a >> 3) & 7, undefined, checkpoint)) return
          break
        case RankOp.Rotate:
          if (!rotate(r, a)) return
          normalizeMist(r)
          break
        case RankOp.Potion:
          if (other === undefined || !useItem(r, a, other, undefined, checkpoint)) return
          undo = null
          break
        case RankOp.Undo: {
          if (!['play', 'shop', 'lost'].includes(r.phase)) return
          const restored = restoreSand(r, undo)
          if (!restored) return
          r = restored
          undo = null
          break
        }
        case RankOp.GiveUp:
          if (!giveUpRank(r)) return
          break
        case RankOp.Buy:
          if (!buy(r, a, other)) return
          undo = null
          break
        case RankOp.Sell:
          if (!sell(r, a)) return
          undo = null
          break
        case RankOp.Fuse:
          if (other !== undefined || !fuse(r, a)) return
          undo = null
          break
        case RankOp.Reroll:
          if (!rollShop(r)) return
          undo = null
          break
        case RankOp.Gift:
          if (!collect(r, a - 1, other)) return
          break
        case RankOp.Camp:
          if (!camp(r, other === undefined ? [a] : [a, other])) return
          break
        case RankOp.Event:
          if (!eventChoice(r, a)) return
          break
        case RankOp.Next:
          if (!advance(r)) return
          undo = null
          break
        default: return
      }
    }
    if ((r.phase !== 'won' && r.phase !== 'lost') || r.total !== c.total || r.deal?.opening !== c.opening ||
        Object.keys(r.deal!.scores).length !== Object.keys(c.scores).length ||
        Object.entries(c.scores).some(([round, score]) => r.deal!.scores[Number(round)] !== score) ||
        clock() >= deadline) return
    return { score: r.total, hero: c.hero }
  } catch { return }
}
