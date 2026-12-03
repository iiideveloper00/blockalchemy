import { RANK_VERSION } from '../src/core/ranking'
import { advance, anyMove, chooseNode, legal, place, visible } from '../src/core/game'
import { eventChoice } from '../src/core/events'
import { dailyRankRun, giveUpRank, rankToken, weeklyRun } from '../src/core/leaderboardReplay'
import { type Run } from '../src/core/model'
import { recordRank, RankOp, type BoardKind } from '../src/core/ranking'
import { accessible, camp, collect, nodeKind } from '../src/core/route'

export function rankPath(r: Run) {
  const depth = r.route.path.length
  const row = r.route.rows[depth]
  const battle = row.findIndex((kind, col) => accessible(r.route, col) &&
    (kind === ['small', 'large', 'boss'][depth] || (depth === 1 && kind === 'elite')))
  return battle < 0 ? row.findIndex((_, col) => accessible(r.route, col)) : battle
}

export function legalPlacements(r: Run) {
  return r.tray.flatMap((tile, index) => {
    if (!tile || !visible(r, index)) return []
    return Array.from({ length: 64 }, (_, cell) => cell).flatMap(cell => {
      const x = cell % 8, y = cell >> 3
      return legal(r, tile, x, y) ? [{ tile, index, x, y }] : []
    })
  })
}

export function rankFixture(board: BoardKind, key: string, reverse = false) {
  const r = board === 'daily' ? dailyRankRun(key) : weeklyRun(key)
  r.ranking = { board, key, actions: [] }
  while (true) {
    if (r.phase === 'route') {
      const col = rankPath(r)
      if (!chooseNode(r, col)) throw Error('Fixture route')
      recordRank(r, RankOp.Node, col)
    } else if (r.phase === 'intro') r.phase = 'play'
    else if (r.phase === 'shop') {
      advance(r)
      recordRank(r, RankOp.Next)
    } else if (r.phase === 'event') {
      eventChoice(r, 1)
      recordRank(r, RankOp.Event, 1)
      advance(r)
      recordRank(r, RankOp.Next)
    } else if (r.phase === 'camp') {
      const tile = r.deck.find(p => p.enchant !== r.route.enchant)!
      camp(r, [tile.id])
      recordRank(r, RankOp.Camp, tile.id)
    } else if (r.phase === 'reward') {
      const gift = nodeKind(r) === 'chest' ? -1 : r.route.gifts[0]
      collect(r, gift)
      recordRank(r, RankOp.Gift, gift + 1)
    } else if (r.phase === 'play') {
      const moves = legalPlacements(r)
      const m = reverse ? moves.at(-1) : moves[0]
      if (!m && !anyMove(r) && giveUpRank(r)) recordRank(r, RankOp.GiveUp)
      else if (m && place(r, m.index, m.x, m.y)) recordRank(r, RankOp.Place, m.index * 64 + m.y * 8 + m.x)
      else throw Error('Fixture placement')
    } else if (r.phase === 'won' || r.phase === 'lost') break
    else throw Error('Fixture phase ' + r.phase)
  }
  return { token: rankToken(r)!, score: r.total, version: RANK_VERSION, gaps: r.ranking.actions.map((_, i) => i ? 5 : 0) }
}
