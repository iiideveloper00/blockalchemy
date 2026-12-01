import { describe, expect, it } from 'vitest'
import { chooseNode, newRun, place, restoreSand, useItem } from '../src/core/game'
import {
  boardAt,
  comboTier,
  endingTitle,
  gemCode,
  highlights,
  legendary,
  packBoard,
} from '../src/core/replay'
import { encode, fresh, sync, type Save } from '../src/core/profile'
import { SaveJournal, saveKey } from '../src/core/storage'

const day = '2026-12-02'
const single = { id: 0, shape: 0, spin: 0, element: 1 as const }
function battle() {
  const r = newRun(123)
  chooseNode(r, r.route.rows[0].indexOf('small'))
  r.phase = 'play'
  r.target = 1000000
  r.tray = [{ ...single }, { ...single }, { ...single }]
  return r
}
function reload(s: Save) {
  return new SaveJournal(
    () => ({ getItem: (k) => (k === saveKey ? encode(s) : null), setItem() {} }),
    () => day,
  ).load()
}
describe('highlight records', () => {
  it('includes both exact thresholds and the three sustained combo tiers', () => {
    expect([149, 150, 49999, 50000].map((n, i) => legendary(n, i < 2 ? 100 : 100000))).toEqual([
      false,
      true,
      false,
      true,
    ])
    expect([4, 5, 9, 10, 14, 15, 80].map(comboTier)).toEqual([0, 1, 1, 2, 2, 3, 3])
  })
  it('keeps the exact drop and settlement when the reward clears the live board', () => {
    const r = battle()
    r.target = 40
    r.board[63] = { element: 4, born: 0, piece: -1 }
    for (let i = 1; i < 8; i++) r.board[i] = { element: 1, piece: 2, born: 0 }
    const before = packBoard(r.board),
      result = place(r, 0, 0, 0, 1000)!
    const clip = r.replay!.best!,
      event = clip.events[clip.focus]
    expect(event.before).toBe(before)
    expect([...boardAt(event, 'landed')].map((c) => (c.charCodeAt(0) - 49) % 5)).toEqual(r.bestHand!.board)
    expect(event.removed).toEqual(result.removed)
    expect(event.after.slice(0, 8)).toBe('0'.repeat(8))
    expect(event.after.charCodeAt(63) - 48).toBe(gemCode(4))
    expect(r.board.every((g) => !g)).toBe(true)
    expect([clip.chips, clip.mult, event.score]).toEqual([result.chips, result.mult, result.score])
    expect(clip.legend).toBe(true)
  })
  it('captures four seconds on either side including board-changing potions and survives reload', () => {
    const r = battle()
    place(r, 0, 0, 5, 100)
    place(r, 1, 0, 4, 4500)
    for (let i = 1; i < 8; i++) r.board[i] = { element: 1, piece: 2, born: 0 }
    place(r, 2, 0, 0, 7000)
    r.items = ['hammer', 'hammer']
    useItem(r, 0, 32, 11000)
    useItem(r, 0, 40, 11001)
    const s = fresh(day)
    s.run = r
    const recovered = reload(s).run!.replay!.best!
    expect(recovered.focus).toBe(1)
    expect(recovered.events.map((e) => e.at)).toEqual([4500, 7000, 11000])
    expect(recovered.events[2].after[32]).toBe('0')
  })
  it('preserves the first tied record and drops the undone action while keeping the round skip marker', () => {
    const r = battle()
    r.items = ['sand']
    place(r, 0, 0, 0, 1000)
    const undo = structuredClone(r)
    place(r, 1, 1, 0, 1250)
    r.replay!.shownRound = r.round
    expect(r.replay!.best!.at).toBe(1000)
    const restored = restoreSand(r, undo)!
    expect(restored.replay!.recent.map((e) => e.at)).toEqual([1000])
    expect(restored.replay!.shownRound).toBe(r.round)
  })
  it('suppresses a second legendary cut in a round and keeps a separate higher hand', () => {
    const r = battle()
    for (let col = 1; col < 8; col++)
      for (let row = 0; row < 2; row++) r.board[row * 8 + col] = { element: 1, piece: 1, born: 0 }
    r.combo = 1800
    place(r, 0, 0, 0, 1000)
    const first = r.replay!.legend!
    place(r, 1, 0, 1, 1600)
    expect(r.replay!.legend!.at).toBe(first.at)
    expect(r.replay!.best!.at).toBe(1600)
    expect(r.replay!.best!.legend).toBe(false)
    expect(first.events.length).toBe(2)
  })
  it('keeps earlier stage highlights selectable alongside the best after saving', () => {
    const s = fresh(day)
    const r = (s.run = battle())
    r.combo = 1800
    for (let row = 0; row < 3; row++) {
      r.round = row
      for (let col = 1; col < 8; col++) r.board[row * 8 + col] = { element: 1, piece: 1, born: 0 }
      place(r, row, 0, row, 1000 + 11000 * row)
    }
    const choices = highlights(reload(s).run!)
    expect(choices.map((c) => c.round)).toEqual([2, 1, 0])
    expect(choices.every((c) => c.legend && c.focus === 0 && c.events.length === 1)).toBe(true)
  })
  it('awards one wearable title and keeps full or short ending choice through a reload', () => {
    const s = fresh(day)
    for (const ending of ['first', 'short']) {
      s.run = battle()
      s.run.phase = 'won'
      s.run.round = 23
      s.awarded = false
      sync(s, day)
      sync(s, day)
      expect(reload(s).run!.ending).toBe(ending)
      expect(s.profile.sky.titles.filter((n) => n === endingTitle)).toHaveLength(1)
    }
  })
  it('reads v5 history without clips and discards a damaged optional film without losing the run', () => {
    const s = fresh(day)
    s.run = battle()
    s.profile.stats.wins = 1
    expect(reload(s).run!.replay).toBeUndefined()
    expect(reload(s).profile.sky.titles).toContain(endingTitle)
    place(s.run, 0, 0, 0, 5000)
    s.run.replay!.best!.events[0].drop = [64]
    expect(reload(s).run!.seed).toBe(s.run.seed)
    expect(reload(s).run!.replay).toBeUndefined()
  })
})
