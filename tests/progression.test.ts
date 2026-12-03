import { describe, it, expect } from 'vitest'
import { dayKey, type Tile } from '../src/core/model'
import { mutations, weekly, seasonDate } from '../src/core/calendar'
import { encode, fresh, SAVE_VERSION, sync } from '../src/core/profile'
import { SaveJournal, saveKey } from '../src/core/storage'
import { chooseNode, comboLimit, draw, evaluate, newRun, resolveRound, startRound } from '../src/core/game'
import {
  claimStar,
  earnLight,
  edition,
  equipLook,
  equipped,
  hasLook,
  rollSeason,
  source,
  starts,
  tierXP,
} from '../src/core/progression'
import { openTrial, replayTrial, spendHint, trialMove } from '../src/core/modes'
import { trialCatalog } from '../src/core/trialCatalog'
import { rollShop } from '../src/core/shop'

const day = '2026-12-02'
const dot: Tile = { id: 0, shape: 0, spin: 0, element: 0 }
describe('star almanac', () => {
  it('changes on Taiwan Monday and the thirtieth midnight across the year boundary', () => {
    const sunday = Date.parse('2026-12-06T15:59:59.999Z')
    expect(weekly(dayKey(sunday))).toBe('aurora')
    expect(weekly(dayKey(sunday + 1))).toBe('mint')
    expect(weekly('2027-01-25')).toBe('aurora')
    expect(seasonDate('2026-12-31')).toEqual({ season: 0, daysLeft: 1 })
    expect(seasonDate('2027-01-01')).toEqual({ season: 1, daysLeft: 30 })
  })
  it('pays forty tiers once, keeps permanent items and rejects stale season claims', () => {
    const p = fresh(day).profile
    expect(claimStar(p, 0, 0, day)).toBe(false)
    earnLight(p.sky, 700, 400, undefined, day)
    expect(p.sky.xp).toBe(40 * tierXP)
    for (let i = 0; i < 40; i++) {
      expect(claimStar(p, i, 0, day)).toBe(true)
      expect(claimStar(p, i, 0, day)).toBe(false)
    }
    expect(p.sky.titles).toEqual([0, 1, 2, 3])
    expect(hasLook(p, 33)).toBe(true)
    expect(equipLook(p, 33)).toBe(true)
    const tickets = p.sky.tickets,
      wallet = p.sand
    expect(rollSeason(p.sky, '2027-01-01')).toBe(true)
    expect(p.sky).toMatchObject({ season: 1, xp: 0, claimed: [], tickets, frame: 7 })
    expect(edition(1).plate).not.toBe(edition(0).plate)
    earnLight(p.sky, 24, 0, undefined, '2027-01-01')
    expect(claimStar(p, 0, 0, '2027-01-01')).toBe(false)
    expect(claimStar(p, 0, 1, '2027-01-01')).toBe(true)
    expect(p.sand - wallet).toBe(8)
  })
  it('credits only new adventure and daily actions, including a unique seal for the run rule', () => {
    for (const daily of ['', day]) {
      const s = fresh(day),
        r = (s.run = newRun(1, 'apprentice', 0, daily, undefined, false, weekly(day)))
      r.placements = 4
      r.lines = 2
      r.clears = 1
      sync(s, day)
      sync(s, day)
      expect(s.profile.sky).toMatchObject({ xp: 12, stamps: [0] })
      r.lines++
      sync(s, day)
      expect(s.profile.sky.xp).toBe(14)
    }
  })
  it('requires the acquisition source and never deducts twice for an owned look', () => {
    const p = fresh(day).profile
    p.sand = 50
    expect(starts.slice(1).map((n, i) => n - starts[i])).toEqual([12, 8, 6, 8])
    expect(equipLook(p, 4)).toBe(false)
    expect(equipLook(p, 3)).toBe(false)
    p.achievements.push(2)
    expect(equipLook(p, 3)).toBe(true)
    expect(equipLook(p, 14)).toBe(true)
    expect(equipLook(p, 14)).toBe(true)
    expect(equipped(p)).toEqual([3, 2, 0, 0])
    expect(p.sand).toBe(30)
    expect(equipLook(p, 27)).toBe(false)
    expect(source(4, 0)).toEqual({ kind: 'star', value: 8 })
  })
  it('spends three daily hints, then permanent tickets, then dust', () => {
    const s = fresh(day),
      p = s.profile
    p.sky.tickets = 1
    p.sand = 1
    for (let i = 0; i < 3; i++) expect(spendHint(s.modes, p, day)).toBe(true)
    expect(p.sky.tickets).toBe(1)
    expect(spendHint(s.modes, p, day)).toBe(true)
    expect([p.sand, p.sky.tickets]).toEqual([1, 0])
    expect(spendHint(s.modes, p, day)).toBe(true)
    expect(spendHint(s.modes, p, day)).toBe(false)
  })
  it('imports the R07 collection, trial attempt, moonlit brew and hourglass without retroactive bonuses', () => {
    const s = fresh(day),
      r = (s.run = newRun(4))
    chooseNode(r, r.route.rows[0].indexOf('small'))
    s.undo = structuredClone(r)
    s.undoProfile = structuredClone(s.profile)
    s.profile.theme = 2
    s.profile.themes = [0, 2]
    s.modes.stars[52] = 3
    s.modes.trial = { id: 52, moves: trialCatalog[52].solution.slice(0, 2) }
    s.modes.zen = newRun(99)
    startRound(s.modes.zen)
    s.modes.zen.phase = 'play'
    const old = JSON.parse(encode(s))
    old.version = 4
    old.modes.stars.length = 60
    delete old.profile.sky
    delete old.undoProfile.sky
    const journal = new SaveJournal(
      () => ({ getItem: (k) => (k === saveKey ? JSON.stringify(old) : null), setItem() {} }),
      () => day,
    )
    const loaded = journal.load()
    expect(journal.issue).toBeUndefined()
    expect(loaded.version).toBe(SAVE_VERSION)
    expect(loaded.modes).toStrictEqual(s.modes)
    expect(loaded.run).toStrictEqual(r)
    expect(loaded.undoProfile?.sky).toEqual(s.profile.sky)
    expect(hasLook(loaded.profile, 14)).toBe(true)
    expect(loaded.profile.theme).toBe(2)
  })
})
describe('active anomalies', () => {
  it.each(mutations)(
    'executes %s in the same scoring, shop and dealing pipeline used by simulation',
    (mutation) => {
      const r = newRun(107, 'apprentice', 0, '', undefined, false, mutation)
      startRound(r)
      const normal = structuredClone(r)
      delete normal.mutation
      if (mutation === 'mint') {
        rollShop(r, true)
        rollShop(normal, true)
        expect(r.shop.map((o) => o.cost - 2)).toEqual(normal.shop.map((o) => o.cost))
        r.score = r.target
        normal.score = normal.target
        resolveRound(r)
        resolveRound(normal)
        expect(r.reward - normal.reward).toBeGreaterThan(0)
      } else if (mutation === 'frost') {
        expect(r.steps).toBe(21)
        expect(r.board.filter(Boolean)).toHaveLength(2)
      } else if (mutation === 'garden') {
        draw(r)
        expect(r.tray[0]?.enchant).toBe('seed')
      } else {
        r.turn = normal.turn = mutation === 'tide' ? 3 : 0
        r.steps = normal.steps = 4
        for (let i = 8; i < 64; i += 8) r.board[i] = normal.board[i] = { element: 1, piece: 2, born: 0 }
        const a = evaluate(r, dot, 0, 0),
          b = evaluate(normal, dot, 0, 0)
        expect(a.score).toBeGreaterThan(b.score)
        if (mutation === 'cinder') expect(comboLimit(r)).toBe(2)
        if (mutation === 'spire') expect(a.chips - b.chips).toBe(12)
      }
    },
  )
  it('requires an actual gravity drop, ninth edge seam or both seals in the new chapters', () => {
    for (const t of trialCatalog.slice(60)) {
      const r = openTrial(t)
      let dropped = false
      for (const cell of t.solution) {
        const result = trialMove(t, r, cell)!
        dropped ||= !!result.falls?.some(([from, to]) => to > from)
      }
      if (t.gravity) {
        expect(dropped).toBe(true)
        expect(replayTrial({ ...t, gravity: false }, t.solution).phase).not.toBe('won')
      } else if (t.goal === 'duet') {
        expect(r.pure).toBeGreaterThan(0)
        expect(r.board.some((g) => g?.element === 4)).toBe(false)
      } else expect(t.pattern.length).toBe(81)
    }
  })
})
