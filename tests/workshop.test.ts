import { describe, expect, it, vi } from 'vitest'
import * as profile from '../src/core/profile'
import { Journal, backupKey, saveKey } from '../src/core/journal'
import { earn, reconcile, type Program } from '../src/core/events/festival'
import solstice from '../src/core/events/solstice/schedule.json'
import lantern from '../src/core/events/lantern/schedule.json'
import sakura from '../src/core/events/sakura/schedule.json'
import solsticeProgram from '../src/core/events/solstice/program.json'
import lanternProgram from '../src/core/events/lantern/program.json'
import sakuraProgram from '../src/core/events/sakura/program.json'
import { dayKey, type Result } from '../src/core/model'
import { newRun, place } from '../src/core/game'
import { lesson, lessonDrops } from '../src/core/lesson'
import { claimStar, tierXP } from '../src/core/progression'
import { dailyBondLimit, earnBond, equipFurnishing, furnishings, growth, slotFor, unlockFurnishings } from '../src/core/workshop'
import { furnishingNames } from '../src/i18n/workshop'

const day = '2026-12-02'
const midnight = Date.parse('2026-12-03T00:00:00+08:00')

describe('workshop', () => {
  it('caps tile bond per Taiwan day and reaches all three growth stages', () => {
    const w = profile.fresh(day).profile.workshop
    expect(earnBond(w, 49, midnight - 1)).toBe(false)
    expect(w.bond).toBe(0)
    w.familiar = 0
    expect(growth(w.bond)).toBe(0)
    expect(earnBond(w, 47, midnight - 2)).toBe(false)
    expect(earnBond(w, 8, midnight - 1)).toBe(true)
    expect(earnBond(w, 8, midnight - 1)).toBe(false)
    expect(w.today).toBe(dailyBondLimit)
    expect(growth(w.bond)).toBe(1)
    expect(earnBond(w, 68, midnight)).toBe(false)
    expect(w).toMatchObject({ bond: 96, day: '2026-12-03', today: 48 })
    expect(earnBond(w, 48, midnight - 1)).toBe(false)
    expect(earnBond(w, 48, midnight + 86400000)).toBe(true)
    expect(growth(w.bond)).toBe(2)
  })

  const cases = furnishings.map(([kind, goal, milestone], id) => ({
    label: `${id + 1}. ${furnishingNames[id][0]} · ${kind} ${goal}${milestone === undefined ? '' : '/' + (milestone + 1)}`,
    kind, goal, milestone, id,
  }))
  it.each(cases)('unlocks $label', ({ kind, goal, milestone, id }) => {
    const s = profile.fresh(day), p = s.profile, w = p.workshop
    unlockFurnishings(p)
    expect(w.owned).not.toContain(id)
    expect(equipFurnishing(w, slotFor(id), id)).toBe(false)
    if (kind === 'award') {
      const [stat, target] = profile.statAchievementRules[goal]
      p.stats[stat] = target
      s.run = newRun(1)
      profile.sync(s, day)
    } else if (kind === 'star') {
      p.sky.xp = (goal + 1) * tierXP
      expect(claimStar(p, goal, p.sky.season, day)).toBe(true)
      profile.visit(s, '2027-12-02')
    } else if (kind === 'hero') {
      s.run = newRun(1)
      s.run.peakGold = 30
      s.run.round = 12
      s.run.best = 10000
      profile.sync(s, day)
    } else if (kind === 'login') {
      for (let i = 1; i <= goal; i++) profile.visit(s, '2026-12-0' + i)
      profile.visit(s, '2026-12-09')
    } else if (kind === 'heat') {
      s.run = newRun(1, 'apprentice', goal)
      s.run.phase = 'won'
      profile.sync(s, day)
    } else {
      const event = [solstice, lantern, sakura][goal - 1]
      const program = [solsticeProgram, lanternProgram, sakuraProgram][goal - 1] as Program
      const at = Date.parse(event.start)
      const { metric, goal: threshold } = program.milestones[milestone!]
      const ledger = reconcile(p, event, at)!
      ledger.total[metric] = threshold - 1
      unlockFurnishings(p)
      expect(w.owned).not.toContain(id)
      earn(p, event, program, { lines: [[0]], drops: 1, dropChain: 2 } as Result, at)
      unlockFurnishings(p)
      const end = Date.parse(event.end)
      reconcile(p, event, end)
      expect(profile.decodeSave(profile.encode(s), dayKey(end)).profile.workshop.owned).toContain(id)
    }
    expect(w.owned).toContain(id)
    expect(equipFurnishing(w, (slotFor(id) + 1) % 6, id)).toBe(false)
    expect(equipFurnishing(w, slotFor(id), id)).toBe(true)
    unlockFurnishings(p)
    expect(w.owned.filter(i => i === id)).toHaveLength(1)
  })

  it.each([2, 3, 4, 5, 6])('preserves v%i progress and adds cosmetics to both profiles', version => {
    const s = profile.fresh(day)
    s.profile.sand = 53
    s.profile.achievements.push(0)
    s.profile.heat = 4
    s.run = newRun(42)
    s.undo = structuredClone(s.run)
    s.undoProfile = structuredClone(s.profile)
    const raw = JSON.stringify({ ...s, version, profile: { ...s.profile, workshop: undefined },
      undoProfile: { ...s.undoProfile, workshop: undefined } })
    const upgraded = profile.decodeSave(raw, day)
    expect(upgraded.version).toBe(profile.SAVE_VERSION)
    expect(upgraded.profile.sand).toBe(53)
    expect(upgraded.run).toEqual(s.run)
    expect(upgraded.undo).toEqual(s.undo)
    expect(upgraded.profile.workshop).toMatchObject({ familiar: -1, owned: [0, 2, 7, 13, 27] })
    expect(upgraded.undoProfile?.workshop).toEqual(upgraded.profile.workshop)
  })

  it('keeps both v7 slots on disk when a v6 client starts', () => {
    const saved = profile.fresh(day)
    saved.profile.workshop.familiar = 2
    const disk = new Map([[saveKey, JSON.stringify({ ...saved, version: 7 })], [backupKey, JSON.stringify({ ...profile.fresh(day), version: 7 })]])
    const before = [...disk]
    const ceiling = vi.spyOn(profile, 'SAVE_VERSION', 'get').mockReturnValue(6 as typeof profile.SAVE_VERSION)
    try {
      const cached = new Journal(() => ({
        getItem: key => disk.get(key) ?? null,
        setItem: (key, value) => { disk.set(key, value) },
      }), () => day, () => undefined)
      const local = cached.load()
      expect(cached.issue).toBe('newerSave')
      expect(cached.write(local)).toBe(false)
      expect([...disk]).toEqual(before)
    } finally {
      ceiling.mockRestore()
    }
  })

  it('adds the previewed points in every tutorial step', () => {
    let r = lesson(0), total = 0
    lessonDrops.forEach(([anchor], step) => {
      if (step) r = lesson(step, r)
      expect(r.score).toBe(total)
      const result = place(r, 0, anchor % 8, anchor >> 3)!
      expect(result.score).toBeGreaterThan(0)
      total += result.score
      expect(r.score).toBe(total)
    })
  })
})
