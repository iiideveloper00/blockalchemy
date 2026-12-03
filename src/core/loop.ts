import {
  achievementRules,
  masteryLevel,
  masteryThresholds,
  missionGoals,
  type Daily,
  type Save,
} from './profile'

export const completedMissions = (d: Daily) => missionGoals(d.day).map((n, i) => d.progress[i] >= n)
export const claimableDust = (d: Daily) =>
  completedMissions(d).filter((done, i) => done && !d.claimed[i]).length * 5
const hour = 3_600_000
export const welcomeDue = (s: Save, now: number) =>
  s.visits.lastActive > 0 && now - s.visits.lastActive > 8 * hour
export const installDue = (s: Save, now: number) =>
  (s.visits.firstLayer || s.profile.stats.level >= 2 || s.visits.opens >= 3) &&
  (!s.visits.dismissedAt || now - s.visits.dismissedAt >= 7 * 24 * hour)

type Goal = {
  kind: 'mastery' | 'mission' | 'achievement' | 'chapter' | 'record'
  id: number
  value: number
  target: number
}
export function nextGoals(s: Save, hero: number, trialChapter?: number): Goal[] {
  const p = s.profile,
    goals: Goal[] = []
  const xp = p.mastery[hero],
    lv = masteryLevel(xp)
  if (lv < masteryThresholds.length)
    goals.push({
      kind: 'mastery',
      id: lv + 1,
      value: xp - masteryThresholds[lv - 1],
      target: masteryThresholds[lv] - masteryThresholds[lv - 1],
    })
  missionGoals(p.daily.day).forEach((target, id) => {
    const value = p.daily.progress[id]
    if (value < target) goals.push({ kind: 'mission', id, value, target })
  })
  achievementRules.forEach(([stat, target], id) => {
    const value = stat === 'recipes' ? p.recipes.length : p.stats[stat]
    if (!p.achievements.includes(id) && value < target)
      goals.push({ kind: 'achievement', id, value, target })
  })
  for (let id = 0; id < s.modes.stars.length / 10; id++) {
    const value = s.modes.stars.slice(id * 10, id * 10 + 10).reduce((sum, n) => sum + n, 0)
    if (value === 30) continue
    const chapter: Goal = { kind: 'chapter', id, value, target: 30 }
    if (trialChapter === id) return [chapter]
    if (value > 0) goals.push(chapter)
  }
  if (!goals.length) goals.push({ kind: 'record', id: 0, value: p.stats.best, target: p.stats.best + 1 })
  goals.sort((a, b) => b.value / b.target - a.value / a.target)
  return goals.slice(0, goals[1] && goals[1].value >= 0.8 * goals[1].target ? 2 : 1)
}
