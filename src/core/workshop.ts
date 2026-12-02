import { dayKey } from './model'
import type { Profile } from './profile'

export const familiarCount = 3
export const dailyBondLimit = 48
export const slotCount = 6
export const furnishingsPerSlot = 5
export const defaultFurnishing = -1

// Each consecutive group of five belongs to one of the six scene slots.
export const furnishings = [
  ['award', 0], ['star', 4], ['heat', 1], ['festival', 1, 0], ['heat', 6],
  ['award', 2], ['hero', 3], ['heat', 2], ['festival', 2, 0], ['heat', 7],
  ['award', 6], ['star', 9], ['hero', 2], ['heat', 3], ['festival', 3, 0],
  ['login', 7], ['festival', 1, 4], ['festival', 2, 4], ['festival', 3, 4], ['heat', 8],
  ['award', 7], ['hero', 4], ['heat', 4], ['star', 19], ['heat', 9],
  ['award', 8], ['award', 10], ['heat', 0], ['heat', 5], ['heat', 10],
] as const
export const slotFor = (id: number) => Math.floor(id / furnishingsPerSlot)

export const freshWorkshop = () => ({
  familiar: -1,
  bond: 0,
  day: '',
  today: 0,
  owned: [] as number[],
  worn: Array<number>(slotCount).fill(defaultFurnishing),
})
export type Workshop = ReturnType<typeof freshWorkshop>
export const growth = (bond: number) => bond >= 144 ? 2 : bond >= 48 ? 1 : 0

export function earnBond(w: Workshop, tiles: number, now = Date.now()) {
  if (w.familiar < 0 || !Number.isSafeInteger(tiles) || tiles <= 0) return false
  const day = dayKey(now)
  if (day < w.day) return false
  if (day > w.day) {
    w.day = day
    w.today = 0
  }
  const points = Math.min(dailyBondLimit - w.today, tiles)
  const before = growth(w.bond)
  w.today += points
  w.bond += points
  return growth(w.bond) > before
}

export function unlockFurnishings(p: Profile, wonHeat?: number) {
  const { owned } = p.workshop
  furnishings.forEach(([source, goal, milestone], id) => {
    if (owned.includes(id)) return
    const earned = source === 'award' ? p.achievements.includes(goal)
      : source === 'star' ? p.sky.claimed.includes(goal)
      : source === 'hero' ? p.heroes.includes(goal)
      : source === 'login' ? p.login.streak >= goal
      : source === 'heat' ? p.heat > goal || wonHeat === goal
      : p.festivals[goal]?.paid.includes(milestone)
    if (earned) owned.push(id)
  })
}

export function equipFurnishing(w: Workshop, slot: number, id: number) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount ||
      (id !== defaultFurnishing && (!w.owned.includes(id) || slotFor(id) !== slot))) return false
  w.worn[slot] = id
  return true
}

export function validWorkshop(w: Workshop) {
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0
  return w && Number.isInteger(w.familiar) && w.familiar >= -1 && w.familiar < familiarCount &&
    nat(w.bond) && nat(w.today) && w.today <= Math.min(w.bond, dailyBondLimit) &&
    typeof w.day === 'string' && (w.day === '' ? w.today === 0 : /^\d{4}-\d{2}-\d{2}$/.test(w.day)) &&
    Array.isArray(w.owned) && w.owned.every(id => nat(id) && id < furnishings.length) &&
    Array.isArray(w.worn) && w.worn.length === slotCount &&
    w.worn.every((id, i) => id === defaultFurnishing || (w.owned.includes(id) && slotFor(id) === i))
}
