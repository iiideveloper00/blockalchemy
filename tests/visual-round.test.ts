import { describe, expect, it } from 'vitest'
import { chooseNode, clearStars, newRun, resolveRound } from '../src/core/game'
import { encode, fresh, migrate, sync } from '../src/core/profile'

describe('illustrated stage settlement', () => {
  it.each([
    [300, 1],
    [374, 1],
    [375, 2],
    [449, 2],
    [450, 3],
    [9000, 3],
  ])('grades %i points against 300 as %i stars', (score, stars) => {
    expect(clearStars(score, 300)).toBe(stars)
  })
  it('keeps the receipt across reload and credits its sand once', () => {
    const s = fresh()
    const r = newRun(22)
    s.run = r
    chooseNode(r, r.route.rows[0].indexOf('small'))
    sync(s)
    r.score = r.target
    resolveRound(r)
    sync(s)
    const restored = migrate(encode(s))
    expect(restored.run?.clearPending).toBe(true)
    sync(restored)
    expect(restored.profile.sand).toBe(1)
    delete restored.run!.clearPending
    restored.run!.phase = 'lost'
    sync(restored)
    expect(restored.sandEarned).toBe(3)
    expect(restored.profile.sand).toBe(3)
  })
  it('includes pre-upgrade clears in the final purse and preserves the total victory award', () => {
    const s = fresh(),
      r = newRun(32)
    s.run = r
    r.clears = 8
    sync(s)
    expect(s.profile.sand).toBe(0)
    r.round = 23
    r.phase = 'play'
    r.score = r.target = 300
    resolveRound(r)
    sync(s)
    expect(s.profile.sand).toBe(2 + 9 + 12)
    expect(s.sandEarned).toBe(s.profile.sand)
    sync(s)
    expect(s.profile.sand).toBe(23)
  })
  it('credits subsequent endless stages individually', () => {
    const s = fresh(),
      r = newRun(23)
    s.run = r
    r.endless = true
    r.round = 24
    s.awarded = true
    s.sandEarned = 22
    sync(s)
    r.phase = 'play'
    r.score = r.target = 300
    resolveRound(r)
    sync(s)
    sync(s)
    expect(s.sandEarned).toBe(23)
    expect(s.profile.sand).toBe(1)
  })
})
