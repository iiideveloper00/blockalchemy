import { dayKey } from './model'
import { mutations, seasonDate, type Mutation } from './calendar'
import type { Profile } from './profile'
import { unlockFurnishings } from './workshop'

export const sections = ['material', 'board', 'pot', 'frame'] as const
export const starts = [0, 12, 20, 26, 34] as const
export const sectionOf = (id: number) => (id < 12 ? 0 : id < 20 ? 1 : id < 26 ? 2 : 3)
export type Reward = { kind: 'look' | 'dust' | 'hint' | 'title'; value: number }
const look = (value: number): Reward => ({ kind: 'look', value })
const dust = (value: number): Reward => ({ kind: 'dust', value })
const hint = (value: number): Reward => ({ kind: 'hint', value })
const title = (value: number): Reward => ({ kind: 'title', value })

const moonTide: Reward[] = [
  look(2),
  dust(4),
  hint(1),
  look(28),
  look(15),
  dust(6),
  hint(2),
  look(4),
  dust(8),
  title(0),
  look(22),
  dust(8),
  hint(2),
  look(7),
  look(30),
  dust(10),
  hint(2),
  look(18),
  dust(12),
  title(1),
  look(24),
  dust(12),
  hint(2),
  look(10),
  look(32),
  dust(14),
  hint(3),
  look(19),
  dust(16),
  title(2),
  look(11),
  dust(16),
  hint(3),
  look(25),
  dust(18),
  hint(3),
  dust(20),
  look(33),
  dust(24),
  title(3),
]
// Additional seasons can supply their own reward track and illustration plate.
export const seasons = [
  { rewards: moonTide, plate: 0 },
  { rewards: moonTide, plate: 1 },
  { rewards: moonTide, plate: 2 },
]
export const edition = (season: number) => seasons[season % seasons.length]
export const tierXP = 24
export const freshSky = (day: string) => ({
  season: seasonDate(day).season,
  xp: 0,
  claimed: [] as number[],
  owned: [0, 20, 26],
  material: 0,
  pot: 0,
  frame: 0,
  tickets: 0,
  titles: [] as number[],
  title: -1,
  stamps: [] as number[],
})
export type Sky = ReturnType<typeof freshSky>
export function rollSeason(s: Sky, day = dayKey()) {
  const { season } = seasonDate(day)
  if (season <= s.season) return false
  s.season = season
  s.xp = 0
  s.claimed = []
  return true
}
export function earnLight(s: Sky, placements: number, lines: number, mutation?: Mutation, day = dayKey()) {
  rollSeason(s, day)
  s.xp = Math.min(edition(s.season).rewards.length * tierXP, s.xp + (placements + lines) * (mutation ? 2 : 1))
}
export function markSky(s: Sky, mutation: Mutation) {
  const id = mutations.indexOf(mutation)
  if (!s.stamps.includes(id)) s.stamps.push(id)
}
export const achievementLooks: Record<number, number> = { 3: 2, 6: 7, 9: 12, 16: 10, 23: 11, 29: 8, 31: 18 }
export const price = (id: number) => (id === 13 ? 10 : id === 14 ? 20 : 8 + id * 2)
export function hasLook(p: Profile, id: number) {
  if (sectionOf(id) === 1) return p.themes.includes(id - 12) || p.achievements.includes(achievementLooks[id])
  return p.sky.owned.includes(id) || p.achievements.includes(achievementLooks[id])
}
export const equipped = (p: Profile) => [p.sky.material, p.theme, p.sky.pot, p.sky.frame]
export function source(id: number, season: number) {
  const tier = edition(season).rewards.findIndex((r) => r.kind === 'look' && r.value === id)
  if (tier >= 0) return { kind: 'star', value: tier + 1 } as const
  if (id in achievementLooks) return { kind: 'award', value: achievementLooks[id] } as const
  return { kind: 'gemdust', value: price(id) } as const
}
function grantLook(p: Profile, id: number) {
  if (sectionOf(id) === 1) p.themes.push(id - 12)
  else p.sky.owned.push(id)
}
export function equipLook(p: Profile, id: number) {
  if (!Number.isInteger(id) || id < 0 || id >= starts[4]) return false
  if (!hasLook(p, id)) {
    const via = source(id, p.sky.season)
    if (via.kind !== 'gemdust' || p.sand < via.value) return false
    p.sand -= via.value
    grantLook(p, id)
  }
  const group = sectionOf(id),
    value = id - starts[group]
  if (group === 1) p.theme = value
  else if (group === 0) p.sky.material = value
  else if (group === 2) p.sky.pot = value
  else p.sky.frame = value
  return true
}
export function claimStar(p: Profile, tier: number, displayedSeason: number, day = dayKey()) {
  const s = p.sky
  rollSeason(s, day)
  const reward = edition(s.season).rewards[tier]
  if (displayedSeason !== s.season || !reward || s.claimed.includes(tier) || s.xp < (tier + 1) * tierXP)
    return false
  s.claimed.push(tier)
  if (reward.kind === 'dust') p.sand += reward.value
  if (reward.kind === 'hint') s.tickets += reward.value
  if (reward.kind === 'title') {
    const id = edition(s.season).plate * 4 + reward.value
    if (!s.titles.includes(id)) s.titles.push(id)
    s.title = id
  }
  if (reward.kind === 'look') {
    if (hasLook(p, reward.value)) p.sand += 8
    else grantLook(p, reward.value)
  }
  unlockFurnishings(p)
  return true
}
