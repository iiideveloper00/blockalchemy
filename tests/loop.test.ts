import { expect, it } from 'vitest'
import { claimableDust, completedMissions, installDue, nextGoals, welcomeDue } from '../src/core/loop'
import { achievementRules, fresh, missionGoals } from '../src/core/profile'
import { SaveJournal, saveKey } from '../src/core/storage'
import { chooseNode, newRun } from '../src/core/game'

it('migrates R06 visits without changing an in-progress round or its undo snapshot', () => {
  const s = fresh()
  const r = (s.run = newRun(47))
  chooseNode(r, r.route.rows[0].indexOf('small'))
  s.undo = structuredClone(r)
  s.undoProfile = structuredClone(s.profile)
  const { visits, ...old } = s
  const journal = new SaveJournal(() => ({
    getItem: (k) => (k === saveKey ? JSON.stringify(old) : null),
    setItem() {},
  }))
  expect(journal.load()).toEqual(s)
  expect(journal.issue).toBeUndefined()
})

it('offers installation at either milestone and respects the full seven-day cooldown', () => {
  const s = fresh(),
    now = 1_800_000_000_000,
    week = 7 * 86_400_000
  s.visits.opens = 2
  expect(installDue(s, now)).toBe(false)
  s.visits.firstLayer = true
  expect(installDue(s, now)).toBe(true)
  s.visits.firstLayer = false
  s.visits.opens++
  expect(installDue(s, now)).toBe(true)
  s.visits.dismissedAt = now
  expect(installDue(s, now + week - 1)).toBe(false)
  expect(installDue(s, now + week)).toBe(true)
})

it('welcomes only after eight hours away and counts only claimable dust', () => {
  const s = fresh(),
    now = 32_000_000
  expect(welcomeDue(s, now)).toBe(false)
  s.visits.lastActive = now
  expect(welcomeDue(s, now + 8 * 3_600_000)).toBe(false)
  expect(welcomeDue(s, now + 8 * 3_600_000 + 1)).toBe(true)
  const d = s.profile.daily
  d.progress = missionGoals(d.day)
  d.progress[2]--
  d.claimed[0] = true
  expect(completedMissions(d)).toEqual([true, true, false])
  expect(claimableDust(d)).toBe(5)
})

it('ranks unfinished goals by progress within the current mastery level', () => {
  const s = fresh()
  s.profile.mastery[0] = 9
  s.profile.daily.progress[0] = missionGoals(s.profile.daily.day)[0] - 1
  const goals = nextGoals(s, 0)
  expect(goals.map((g) => g.kind)).toEqual(['mission', 'mastery'])
  expect(goals[1]).toMatchObject({ id: 3, value: 5, target: 6 })
  s.profile.daily.progress = missionGoals(s.profile.daily.day)
  s.profile.achievements = achievementRules.map((_, i) => i)
  s.profile.mastery[0] = 108
  expect(nextGoals(s, 0)).toEqual([{ kind: 'record', id: 0, value: 0, target: 1 }])
})

it('tracks real chapter stars and chooses a new goal after collecting all thirty', () => {
  const s = fresh()
  s.modes.stars.fill(3, 10, 20)
  s.modes.stars[15] = 2
  expect(nextGoals(s, 0)[0]).toEqual({ kind: 'chapter', id: 1, value: 29, target: 30 })
  expect(nextGoals(s, 0, 1)).toHaveLength(1)
  s.modes.stars[15] = 3
  expect(nextGoals(s, 0, 1).some((goal) => goal.kind === 'chapter' && goal.id === 1)).toBe(false)
})
