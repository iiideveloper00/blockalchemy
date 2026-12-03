import type { Run } from './model'
import { removeRelic } from './relicSeats'

export const firstSage = 72
export const recipes = [
  [0, 19], [15, 43], [16, 52], [14, 45], [17, 18], [3, 20],
  [12, 32], [7, 60], [24, 63], [11, 62], [4, 6], [9, 65],
] as const
export const materials = (id: number) => recipes[id - firstSage]
export const ingredients = (r: Run, recipe: number) =>
  recipes[recipe]?.map(id => r.relics.findIndex(it => it.id === id && !it.temporary))
export const paired = (r: Run, recipe: number) => ingredients(r, recipe)?.every(slot => slot >= 0) ?? false
export const canFuseHere = (r: Run) => r.phase === 'route' || r.phase === 'reward' || r.phase === 'shop'
export const readyToFuse = (r: Run, recipe: number) =>
  canFuseHere(r) && !!(r.brewed && (r.brewed & (1 << recipe))) &&
  paired(r, recipe) && !r.relics.some(it => it.id === firstSage + recipe)

// The shelf and gift generators keep treating used ingredients as held
// while their sage is equipped. Their candidate order and RNG stay stable.
export const reserved = (r: Run, id: number) =>
  r.relics.some(it => it.id === id || materials(it.id)?.some(part => part === id))

export function partnerRecipe(r: Run, id: number) {
  return recipes.findIndex(([a, b]) => (a === id || b === id) &&
    !reserved(r, id) && r.relics.some(it => !it.temporary && it.id === (a === id ? b : a)))
}

export function pruneBrewing(r: Run) {
  if (!r.brewed) return
  const stillHeld = recipes.reduce((mask, _, i) => paired(r, i) ? mask | (1 << i) : mask, 0)
  r.brewed &= stillHeld
  if (!r.brewed) delete r.brewed
}

export function brew(r: Run) {
  const mask = recipes.reduce((value, _, i) => paired(r, i) ? value | (1 << i) : value, 0)
  if (mask) r.brewed = mask
}

export function fuse(r: Run, recipe: number) {
  if (!Number.isInteger(recipe) || !readyToFuse(r, recipe)) return false
  const [a, b] = ingredients(r, recipe)!
  const id = firstSage + recipe
  r.relicSeats ??= r.relics.map((_, index) => index)
  r.relics[a] = { id, paid: r.relics[a].paid + r.relics[b].paid, charge: 0 }
  removeRelic(r, b)
  if (!r.owned.includes(id)) r.owned.push(id)
  ;(r.fusions ??= []).push(recipe)
  pruneBrewing(r)
  return true
}
