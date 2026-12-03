import { enchants, hash, pick, shuffle, type NodeKind, type Run, type Route } from './model'
import { grant, slots } from './shop'
import { relics } from './relics'
import { firstSage, pruneBrewing, reserved } from './fusion'
import { equipRelic } from './relicSeats'

const stops = ['chest', 'shop', 'event', 'camp'] as const
export const ordinary = (kind?: NodeKind) => kind === 'small' || kind === 'large'
export function chart(seed: number, floor: number): Route {
  // Independent chart stream: purchases and previews cannot reroll geography.
  const source = { rng: hash(seed + '/atlas/' + floor) }
  const services = shuffle(source, stops)
  const rows: NodeKind[][] = [
    shuffle<NodeKind>(source, ['small', services[0], pick(source, ['large', 'elite'] as const)]),
    shuffle<NodeKind>(source, [pick(source, ['large', 'elite'] as const), services[1], services[2]]),
    ['boss'],
  ]
  return { rows, path: [], event: -1, gifts: [], enchant: 'foil' }
}
export function accessible(route: Route, col: number) {
  const depth = route.path.length
  return (
    Number.isInteger(col) && !!route.rows[depth]?.[col] && (depth !== 1 || Math.abs(col - route.path[0]) <= 1)
  )
}
export const nodeKind = (r: Run) => r.route.rows[r.route.path.length - 1]?.[r.route.path.at(-1)!]
export function giftOptions(r: Run, minimum: number) {
  return shuffle(
    r,
    r.pool.filter((id) => !reserved(r, id) && relics[id].rarity >= minimum),
  ).slice(0, 3)
}
export function equipGift(r: Run, id: number, replace?: number) {
  if (id >= firstSage || reserved(r, id)) return false
  if (r.relics.length >= slots(r)) {
    if (replace === undefined || !r.relics[replace]) return false
    r.relics.splice(replace, 1, grant(id))
  } else equipRelic(r, grant(id))
  pruneBrewing(r)
  if (!r.owned.includes(id)) r.owned.push(id)
  return true
}
export function collect(r: Run, id: number, replace?: number) {
  if (r.phase !== 'reward') return false
  if (id === -1 && nodeKind(r) === 'chest') r.gold += 8
  else if (!r.route.gifts.includes(id) || !equipGift(r, id, replace)) return false
  r.peakGold = Math.max(r.gold, r.peakGold)
  delete r.clearPending
  r.phase = 'route'
  return true
}
export function camp(r: Run, ids: number[]) {
  if (r.phase !== 'camp' || !ids.every((id) => r.deck.some((p) => p.id === id))) return false
  if (ids.length === 1) {
    const piece = r.deck.find((p) => p.id === ids[0])!
    if (piece.enchant === r.route.enchant) return false
    piece.enchant = r.route.enchant
  } else if (ids.length === 2 && ids[0] !== ids[1] && r.deck.length > 2) {
    r.deck = r.deck.filter((p) => !ids.includes(p.id))
  } else return false
  r.phase = 'route'
  return true
}
export function campEnchant(r: Run) {
  return pick(
    r,
    enchants.filter((e) => r.deck.some((p) => p.enchant !== e)),
  )
}
