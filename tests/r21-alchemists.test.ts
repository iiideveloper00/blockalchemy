import { describe, expect, it, vi } from 'vitest'
import { bestMove } from '../src/core/ai'
import { acceptRun, decodeChallenge, encodeChallenge, fromResult, verdict } from '../src/core/challenge'
import { chooseNode, evaluate, newRun, place } from '../src/core/game'
import { backupKey, Journal, saveKey } from '../src/core/journal'
import { alchemists, dailyHeroes, growthAt, hash, potionSlots, type Alchemist, type Run } from '../src/core/model'
import { replayTrial } from '../src/core/modes'
import * as profile from '../src/core/profile'
import { growthOf } from '../src/core/replay'
import { buy, grant } from '../src/core/shop'
import { trialCatalog } from '../src/core/trialCatalog'
import historical from './r21-challenges.json'

const day = '2026-12-02'
const oldHeroes = ['apprentice', 'smith', 'merchant', 'witch', 'scholar', 'minimalist', 'engraver', 'weaver']
function battle(hero: Alchemist) {
  const r = newRun(123, hero)
  chooseNode(r, r.route.rows[0].indexOf('small'))
  r.phase = 'play'
  return r
}
const gem = (born: number, element: 0 | 1 | 2 | 3 | 4 = 0) => ({ born, element, piece: 0 })
function single(r: Run) {
  r.tray[0] = { id: 0, shape: 0, element: 1, spin: 0 }
}
function applyMoves(r: Run, moves: number[][]) {
  r.phase = 'play'
  moves.forEach(([index, x, y, spin], i) => {
    r.tray[index]!.spin = spin
    expect(place(r, index, x, y, 100 + 100 * i)).toBeTruthy()
  })
  return r.total
}
function journal(init: [string, string][] = []) {
  const disk = new Map(init)
  return {
    disk, open: () => new Journal(() => ({ getItem: key => disk.get(key) ?? null,
      setItem: (key, value) => { disk.set(key, value) } }), () => day, () => undefined),
  }
}

describe('R21 alchemists', () => {
  it('freezes original daily heroes over 120 dates and appends two alchemists', () => {
    expect(alchemists).toEqual([...oldHeroes, 'gardener', 'sapper'])
    expect(Object.isFrozen(dailyHeroes)).toBe(true)
    for (let offset = -60; offset <= 60; offset++) {
      if (offset === 0) continue
      const date = new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10)
      const r = newRun(0, 'gardener', 5, date)
      expect(r.hero).toBe(oldHeroes[hash(date) % 8])
      r.deal!.scores[0] = 0
      expect(decodeChallenge(encodeChallenge(fromResult(r, 'Daily', 0))).hero).toBe(hash(date) % 8)
    }
  })

  it.each(historical)('replays the original R20 $kind letter and exact score', ({ kind, token, moves, total }) => {
    const c = decodeChallenge(token)
    expect(c.version).toBe(3)
    expect(verdict(c, total)).toBe('drawDuel')
    expect(encodeChallenge(c)).toBe(token)
    const score = kind === 'trial' ? replayTrial(trialCatalog[c.trial!], c.moves!).total :
      applyMoves(acceptRun(c), moves!)
    expect(score).toBe(total)
    expect(c.total).toBe(total)
  })

  it('reissues old heroes in the exact R20 envelope, including from an R21 test save', () => {
    const fixture = historical.find(row => row.kind === 'adventure')!
    const r = acceptRun(decodeChallenge(fixture.token))
    applyMoves(r, fixture.moves!)
    r.deal!.version = 4
    expect(encodeChallenge(fromResult(r, 'R20', 0))).toBe(fixture.token)
  })

  it.each(['gardener', 'sapper'] as const)('replays %s from its format 3 letter', hero => {
    const original = battle(hero), moves: number[][] = []
    while (original.phase === 'play') {
      const { index, x, y, spin } = bestMove(original)!
      moves.push([index, x, y, spin])
      original.tray[index]!.spin = spin
      expect(place(original, index, x, y, moves.length * 100)).toBeTruthy()
    }
    const token = encodeChallenge(fromResult(original, 'R21', 10))
    // R20's decoder only accepts format bytes 1 and 2, before reading hero/heat.
    expect(atob(token.replaceAll('-', '+').replaceAll('_', '/')).charCodeAt(2)).toBe(3)
    const c = decodeChallenge(token), replayed = acceptRun(c)
    expect(c.hero).toBe(alchemists.indexOf(hero))
    expect(c.frame).toBe(10)
    expect(encodeChallenge(c)).toBe(token)
    expect(applyMoves(replayed, moves)).toBe(original.total)
    expect(replayed.replay!.best!.hero).toBe(c.hero)
    expect(replayed.replay!.best!.events.map(e => e.after)).toEqual(original.replay!.best!.events.map(e => e.after))
  })

  it('grows only surviving gems and counts each flower on every scoring line', () => {
    const r = battle('gardener')
    expect(r.steps).toBe(18)
    for (let i = 0; i < 4; i++) {
      single(r)
      const result = place(r, 0, i, 0, 100 + i)!
      expect(i < 3 ? result.blooms : result.blooms?.[0]).toBe(i < 3 ? undefined : 0)
      expect(growthAt(r.board[0], r.turn)).toBe(i)
      expect(growthOf(r.replay!.recent[i].after.charCodeAt(0) - 48)).toBe(i)
    }
    expect(r.blooms).toBe(1)
    r.board.fill(null)
    for (let i = 0; i < 7; i++) r.board[i] = gem(i < 3 ? 0 : r.turn - 1, i < 3 ? 0 : 1)
    single(r)
    const withoutFlowers = evaluate({ ...r, hero: 'apprentice' }, r.tray[0]!, 7, 0)
    const staged = evaluate(r, r.tray[0]!, 7, 0)
    expect(staged.chips).toBe(withoutFlowers.chips)
    expect(staged.mult).toBe(withoutFlowers.mult + 3)
    expect(place(r, 0, 7, 0)!.flowers).toBe(3)
    expect(r.flowerHands).toBe(1)
  })

  it('charges on lines, previews a bounded explosion, then scores it once', () => {
    const r = battle('sapper')
    r.target = 1e6
    for (let i = 0; i < 4; i++) {
      r.board.fill(null)
      for (let x = 0; x < 7; x++) r.board[x] = gem(0)
      single(r)
      expect(place(r, 0, 7, 0)?.blast).toBeUndefined()
      expect(r.fuse).toBe(i + 1)
    }
    r.board.fill(null)
    r.board[1] = gem(0, 1)
    r.board[8] = gem(0, 2)
    r.board[9] = gem(0, 3)
    r.board[7] = gem(0, 0)
    single(r)
    r.relics = [grant(52)]
    const before = structuredClone(r)
    const estimate = evaluate(r, r.tray[0]!, 0, 0)
    expect(r).toEqual(before)
    const result = place(r, 0, 0, 0, 4000)!
    expect(result).toMatchObject({ blast: 0, blastGems: 4, removed: [0, 1, 8, 9], lines: [], score: estimate.score })
    expect(r.board[7]).toBeTruthy()
    expect(r.combo).toBe(5)
    expect(r.lines).toBe(4)
    expect(r.fuse).toBe(0)
    expect(r.blasts).toBe(1)
    expect(r.replay!.recent.at(-1)!.blast).toBe(0)
    expect(potionSlots(r)).toBe(1)
    r.phase = 'shop'
    r.items = ['sand']
    r.shop = [{ kind: 'potion', id: 3, cost: 0 }]
    expect(buy(r, 0)).toBe(false)
  })

  it('migrates a real eight-slot v7 layout and preserves both slots for a cached v7 reader', () => {
    const s = profile.fresh(day), r = battle('weaver')
    s.run = r
    s.undo = structuredClone(r)
    s.prior = profile.metrics(r)
    s.profile.mastery[7] = 13
    s.profile.sand = 43
    s.profile.stats.placed = profile.gardenerUnlock
    s.undoProfile = structuredClone(s.profile)
    const v7 = { ...s, version: 7 }
    for (const p of [v7.profile, v7.undoProfile!]) {
      p.seals.length = p.mastery.length = 8
      for (const key of ['blooms', 'blasts', 'flowerHands', 'blastHands'] as const) {
        delete (p.stats as Partial<profile.Stats>)[key]
        delete (v7.prior! as Partial<profile.Stats>)[key]
      }
    }
    const raw = JSON.stringify(v7), { disk, open } = journal([[saveKey, raw]])
    const current = open(), migrated = current.load()
    expect(migrated.run).toEqual(r)
    expect(migrated.undoProfile!.mastery.slice(7)).toEqual([13, 0, 0])
    expect(migrated.profile.sand).toBe(43)
    expect(migrated.profile.heroes).toContain(8)
    expect(migrated.unlocks).toContain('h8')
    expect(current.write(migrated)).toBe(true)
    expect(disk.get(backupKey)).toBe(raw)
    const saved = [...disk]
    const legacy = vi.spyOn(profile, 'SAVE_VERSION', 'get').mockReturnValue(7 as typeof profile.SAVE_VERSION)
    try {
      const cached = open(), up = cached.load()
      expect(cached.issue).toBe('newerSave')
      expect(cached.write(up)).toBe(false)
      expect([...disk]).toEqual(saved)
    } finally { legacy.mockRestore() }
  })

  it.each(['gardener', 'sapper'] as const)('restores %s board, mechanism and undo in the journal', hero => {
    const r = battle(hero)
    r.turn = 4
    r.board[0] = gem(0)
    r.board[1] = gem(1)
    if (hero === 'sapper') r.fuse = 4
    single(r)
    const s = profile.fresh(day)
    s.run = r
    s.undo = structuredClone(r)
    s.undoProfile = structuredClone(s.profile)
    expect(place(r, 0, 0, 1, 100)).toBeTruthy()
    const { open } = journal(), writer = open()
    writer.load()
    expect(writer.write(s)).toBe(true)
    const saved = open().load()
    expect(saved.run).toEqual(JSON.parse(JSON.stringify(r)))
    expect(saved.undo!.board).toEqual(s.undo.board)
    expect(saved.undo!.fuse).toBe(s.undo.fuse)
  })

  it('grants both unlocks and all four achievements once', () => {
    const s = profile.fresh(day)
    s.run = newRun(1, 'gardener')
    Object.assign(s.run, { placements: profile.gardenerUnlock, lines: profile.sapperUnlock, blooms: 50, flowerHands: 5 })
    profile.sync(s, day)
    expect(s.profile.heroes).toEqual(expect.arrayContaining([8, 9]))
    expect(s.profile.achievements).toEqual(expect.arrayContaining([27, 28]))
    s.prior = null
    s.run = newRun(2, 'sapper')
    Object.assign(s.run, { blasts: 15, blastHands: 3 })
    profile.sync(s, day)
    profile.sync(s, day)
    expect(s.profile.achievements).toEqual(expect.arrayContaining([29, 30]))
    expect(s.unlocks.filter(k => ['a27', 'a28', 'a29', 'a30', 'h8', 'h9'].includes(k)).sort())
      .toEqual(['a27', 'a28', 'a29', 'a30', 'h8', 'h9'])
    expect(profile.decodeSave(profile.encode(s), day).pendingHeroReveals.filter(id => id >= 8)).toEqual([8, 9])
  })
})
