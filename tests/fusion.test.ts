import { describe, expect, it } from 'vitest'
import { rankFixture } from '../scripts/leaderboard-fixtures'
import { aiShop, aiStep, aiTravel } from '../src/core/ai'
import { acceptRun, decodeChallenge, encodeChallenge, fromResult, verifyTrial } from '../src/core/challenge'
import { brew, firstSage, fuse, readyToFuse, recipes } from '../src/core/fusion'
import { advance, calculate, newRun, resolveRound, startRound } from '../src/core/game'
import { Journal, backupKey, saveKey } from '../src/core/journal'
import { dailyRankRun, verifyRank, weeklyRun } from '../src/core/leaderboardReplay'
import { hash, RULES_VERSION, type Gem, type Run, type Tile } from '../src/core/model'
import { replayTrial, trialStars } from '../src/core/modes'
import { discoverRecipe, fresh, poolFor, sageTitle } from '../src/core/profile'
import { RankOp, absentArg } from '../src/core/ranking'
import { randomRelics, setCounts } from '../src/core/relics'
import { chart, equipGift, giftOptions } from '../src/core/route'
import { buy, grant, rollShop, sell } from '../src/core/shop'
import { trialCatalog } from '../src/core/trialCatalog'
import legacy from './r23-legacy.json'
import ranked from './r23-ranked-fusion.json'

const row = (y: number) => Array.from({ length: 8 }, (_, x) => 8 * y + x)
const column = (x: number) => Array.from({ length: 8 }, (_, y) => 8 * y + x)
function score(id: number, lines: number[][], options: Partial<Run> = {}, element: Tile['element'] = 0,
  elements: Gem['element'][] = [], placed = 1) {
  const r = { ...newRun(17), ...options, relics: id < 0 ? [] : [grant(id)] }
  const drop = Array.from({ length: placed }, (_, i) => lines.length ? lines[0][i] : 56 + i)
  const tile: Tile = { element, id: 25, shape: 0, spin: 0 }
  r.board = r.board.slice()
  for (const cell of new Set(lines.flat())) {
    if (!drop.includes(cell)) r.board[cell] = { element: elements[cell] ?? element, born: 0, piece: 11 }
  }
  return calculate(r, tile, drop, lines)
}

describe('sage scoring', () => {
  it('72 grants placement power and makes a strict fire majority pure', () => {
    const gems = [0, 0, 0, 0, 0, 1, 2, 3] as const
    const base = score(-1, [row(0)], {}, 0, [...gems])
    const sage = score(72, [row(0)], {}, 0, [...gems])
    expect([base.pure, sage.pure, sage.chips - base.chips, sage.mult - base.mult]).toEqual([0, 1, 27, 10])
    expect(score(72, [row(0)], {}, 0, [0, 0, 0, 0, 1, 1, 1, 1]).pure).toBe(0)
  })
  it('73 builds multiplier on water and scales it after another element', () => {
    expect(score(73, [], { lastElement: -1 }, 1).mult).toBe(4.5)
    expect(score(73, [], { lastElement: 2 }, 1).mult).toBe(5.85)
    expect(score(73, [], { lastElement: 2 }).mult).toBe(1)
  })
  it('74 ages scored wood to a cap', () => {
    const aged = score(74, [row(0)], { turn: 15 }, 2)
    expect(aged.chips - 41).toBe(7 * 21 + 5)
  })
  it('75 powers gold cells, caps minted coins and scales with the purse', () => {
    const sage = score(75, [row(0)], { golden: 13, gold: 44 }, 3)
    expect([sage.chips, sage.coins, sage.mult]).toEqual([105, 2, 5.6])
    expect(score(75, [row(0)], { golden: 15, gold: 90 }, 3).coins).toBe(0)
  })
  it('76 multiplies a cross and 77 distinguishes exactly two and at least three scored lines', () => {
    expect(score(76, [row(0), column(0)]).mult).toBe(25)
    expect(score(77, [row(0), row(1)]).mult).toBe(18.2)
    expect(score(77, [row(0), row(1), row(2)]).mult).toBe(35)
  })
  it('78 preserves the combo through turn five and caps clear power', () => {
    const opts = { combo: 12, misses: 2 }
    expect(score(78, [], { ...opts, turn: 4 }).mult).toBe(12)
    expect(score(78, [], { ...opts, turn: 5 }).mult).toBe(1)
    expect(score(78, [row(0)], opts).chips).toBe(151)
  })
  it('79 boosts small placements and 80 boosts large placements and heavy clears', () => {
    expect(score(79, [], {}, 0, [], 2).chips).toBe(57)
    expect(score(79, [row(0)], {}, 0, [], 2).mult).toBe(12)
    expect(score(80, [], {}, 0, [], 4).chips).toBe(34)
    expect(score(80, [row(0)], {}, 0, [], 5).mult).toBe(11)
    expect(score(80, [row(0)], {}, 0, [], 5).chips).toBe(90)
  })
  it('81 scores stones and ignores them in purity without making an all-stone line pure', () => {
    const base = score(-1, [row(0)], {}, 2, [2, 2, 4, 2, 2, 4])
    const sage = score(81, [row(0)], {}, 2, [2, 2, 4, 2, 2, 4])
    expect([base.pure, sage.pure, sage.chips - base.chips, sage.coins]).toEqual([0, 1, 50, 6])
    expect(calculate({ ...newRun(0), relics: [grant(81)], board: Array(64).fill({ element: 4, born: 0 }) },
      { element: 2, id: 1, shape: 0, spin: 0 }, [9], [row(0)]).pure).toBe(0)
  })
  it('82 combines four-line and empty-board bonuses, 83 scales early and stacks on even combos', () => {
    const lines = [row(0), row(1), row(2), row(3)]
    const genesis = score(82, lines)
    expect(genesis.mult).toBe(score(-1, lines).mult * 6 * 8)
    expect(genesis.coins).toBe(9)
    expect(score(83, [row(0)], { combo: 1 }).mult).toBe(9.25)
    expect(score(83, [row(0)], { combo: 2 }).mult).toBe(9)
    expect(score(83, [row(0)], { combo: 3 }).mult).toBe(21.3675)
  })
})

describe('brewing and persistence', () => {
  it.each(recipes.map(([a, b], i) => [i, a, b]))('brews recipe %i on a completed stage and replaces A', (i, a, b) => {
    const r = newRun(17)
    r.phase = 'shop'
    r.relics = [grant(b, 6), grant(1), grant(a, 4), grant(2)]
    expect(fuse(r, i)).toBe(false)
    r.phase = 'play'
    expect(fuse(r, i)).toBe(false)
    r.score = r.target
    resolveRound(r)
    expect(readyToFuse(r, i)).toBe(true)
    expect(fuse(r, i)).toBe(true)
    expect(r.relics.map(it => it.id)).toEqual([1, firstSage + i, 2])
    expect(r.relics[1].paid).toBe(10)
    expect(r.relicSeats).toEqual([1, 2, 3])
    expect(r.brewed).toBeUndefined()
    expect(r.owned).toContain(firstSage + i)
    expect(r.fusions).toEqual([i])
    expect(setCounts(r).reduce((sum, count) => sum + count, 0)).toBe(i < 4 ? 1 : 0)
  })

  it('resets when a material is sold or replaced and omits temporary materials', () => {
    const r = newRun(4)
    r.phase = 'shop'
    r.relics = [grant(0), grant(19), grant(10), grant(13), grant(22)]
    brew(r)
    expect(sell(r, 1)).toBe(true)
    r.shop = [{ kind: 'relic', id: 19, cost: 0 }]
    expect(buy(r, 0)).toBe(true)
    expect(fuse(r, 0)).toBe(false)
    brew(r)
    expect(equipGift(r, 5, 4)).toBe(true)
    expect(r.brewed).toBeUndefined()
    r.relics = [grant(0), { ...grant(19), temporary: true }]
    brew(r)
    expect(fuse(r, 0)).toBe(false)
  })

  it('keeps shop, gift, route, board and tray streams stable with fusion', () => {
    const r = newRun(43, 'scholar')
    r.phase = 'shop'
    r.relics = [0, 19, 1, 2, 3].map(id => grant(id))
    r.gold = 50
    brew(r)
    const old = structuredClone(r)
    expect(fuse(r, 0)).toBe(true)
    expect(r.rng).toBe(old.rng)
    expect(rollShop(r)).toBe(rollShop(old))
    expect(r.shop).toEqual(old.shop)
    expect(giftOptions(r, 0)).toEqual(giftOptions(old, 0))
    expect(r.rng).toBe(old.rng)
    r.round = old.round = 2
    expect(advance(r)).toBe(advance(old))
    expect(r.route).toEqual(chart(r.seed, 2))
    expect(r.route).toEqual(old.route)
    startRound(r)
    startRound(old)
    expect(r.board).toEqual(old.board)
    expect(r.tray).toEqual(old.tray)
    expect(r.rng).toBe(old.rng)
  })

  it('keeps sages out of ordinary, daily, weekly, shelf, gift, and Scholar pools', () => {
    const day = '2026-12-03'
    for (const r of [dailyRankRun(day), weeklyRun('2026-11-30'), newRun(10)]) {
      expect(r.pool.every(id => id < firstSage)).toBe(true)
    }
    for (let seed = 0; seed < 24; seed++) {
      const r = newRun(seed, 'scholar', 0, '', [...randomRelics, 72, 83])
      startRound(r)
      rollShop(r, true)
      expect(r.relics.every(it => it.id < firstSage)).toBe(true)
      expect(r.shop.filter(o => o.kind === 'relic').every(o => o.id < firstSage)).toBe(true)
      expect(giftOptions(r, 0).every(id => id < firstSage)).toBe(true)
      expect(equipGift(r, 83)).toBe(false)
    }
  })

  it('migrates v8, retains the backup, reloads brewing and saves all 12 discoveries', () => {
    const day = '2026-12-03', s = fresh(day)
    const old = JSON.stringify(s, (key, value) => key === 'version' ? 8 :
      ['recipes', 'equipped', 'fusionTip'].includes(key) ? undefined : value)
    const state = new Map([[saveKey, old]])
    const journal = new Journal(() => ({ getItem: k => state.get(k) ?? null, setItem: (k, v) => state.set(k, v) }),
      () => day, () => undefined)
    const next = journal.load()
    expect(next.version).toBe(9)
    expect(next.profile.recipes).toEqual([])
    next.run = newRun(12, 'smith')
    next.run.phase = 'shop'
    next.run.relics.push(grant(19))
    next.profile.equipped = [0, 19]
    brew(next.run)
    expect(journal.write(next)).toBe(true)
    expect(state.get(backupKey)).toBe(old)
    const brewing = journal.load()
    expect(readyToFuse(brewing.run!, 0)).toBe(true)
    expect(fuse(brewing.run!, 0)).toBe(true)
    for (let i = 0; i < recipes.length; i++) expect(discoverRecipe(brewing, i)).toBe(true)
    expect(discoverRecipe(brewing, 0)).toBe(false)
    expect(journal.write(brewing)).toBe(true)
    const reread = journal.load()
    expect(reread.run!.relics[0].id).toBe(72)
    expect(reread.profile.recipes).toHaveLength(12)
    expect(reread.profile.achievements).toEqual([31, 32, 33])
    expect(reread.profile.sky.titles).toContain(sageTitle)
    expect(reread.profile.sand).toBe(60)
    expect(poolFor(reread.profile)).not.toContain(72)
  })
})

describe('R22 compatibility', () => {
  it('replays the pre-R23 adventure through its original link and recreates the same result bytes', () => {
    const letter = decodeChallenge(legacy.adventure.token)
    expect(RULES_VERSION).toBe(3)
    const start = acceptRun({ ...letter, opening: undefined })
    const offered = new Set<number>()
    while (start.phase !== 'won' && start.phase !== 'lost') {
      if (start.phase === 'intro') start.phase = 'play'
      else if (start.phase === 'play') aiStep(start)
      else if (start.phase === 'shop') { aiShop(start, undefined, false); advance(start) }
      else aiTravel(start, offered, false)
    }
    const { brewed: _brewed, ...originalFields } = start
    expect(hash(JSON.stringify(originalFields))).toBe(legacy.adventure.hash)
    expect(start.total).toBe(legacy.adventure.total)
    expect(encodeChallenge(fromResult(start, 'R22', 0))).toBe(legacy.adventure.token)
  })

  it('preserves the complete trial certificate and replay state', () => {
    const t = trialCatalog[legacy.trial.id]
    const c = decodeChallenge(legacy.trial.token)
    const r = replayTrial(t, c.moves!)
    expect(verifyTrial(c, t)).toBe(true)
    expect(hash(JSON.stringify(r))).toBe(legacy.trial.hash)
    expect(trialStars(t, r)).toBe(legacy.trial.stars)
  })

  it.each(legacy.ranked)('keeps the old format 4 $board $key submission byte-for-byte', ({ board, key, token, score }) => {
    const kind = board as 'daily' | 'weekly'
    expect(verifyRank(kind, key, token, () => 0)?.score).toBe(score)
    expect(rankFixture(kind, key)).toMatchObject({ score, token })
  })

  it('replays the new operation from a real daily seed and rejects a premature fusion', () => {
    const c = decodeChallenge(ranked.token)
    expect(c.fusion).toBe(true)
    expect(c.actions![ranked.fusionAt]).toBe(RankOp.Fuse + absentArg * 65536)
    expect(verifyRank('daily', ranked.key, ranked.token, () => 0)?.score).toBe(ranked.score)
    c.actions!.splice(0, 0, c.actions!.splice(ranked.fusionAt, 1)[0])
    expect(verifyRank('daily', ranked.key, encodeChallenge(c), () => 0)).toBeUndefined()
  })
})
