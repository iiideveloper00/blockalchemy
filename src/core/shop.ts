import { potionSlots, enchants, pick, potions, random, seedStage, type Run, type Offer, type Relic } from './model'
import { has, relics, stageEffects } from './relics'
import { shapes } from './shapes'
import { firstSage, pruneBrewing, reserved } from './fusion'
import { equipRelic, removeRelic } from './relicSeats'
export const slots = (r: Run) => (r.hero === 'merchant' ? 4 : 5)
export const rollCost = (r: Run) => 2 + r.rerolls + (r.heat >= 3 ? 1 : 0)
export function grant(id: number, paid = 0): Relic {
  return { id, paid, charge: 0 }
}
function shelfPick(r: Run, candidates: number[]) {
  if (!r.deal?.version) return pick(r, candidates)
  // Give each relic a stable priority. Owning an unrelated relic must not shift
  // all the indices in a friend's shop. Only an ineligible offer needs replacing.
  const salt = Math.floor(random(r) * 0x100000000)
  let winner = candidates[0], best = 1
  for (const id of candidates) {
    const priority = random({ rng: salt ^ Math.imul(id + 1, 0x9e3779b1) })
    if (priority < best) { best = priority; winner = id }
  }
  return winner
}
export function rollShop(r: Run, first = false) {
  if (!first) {
    const cost = rollCost(r)
    if (r.phase !== 'shop' || r.gold < cost) return false
    r.gold -= cost
    r.spent += cost
    r.rerolls++
  }
  // Each map node has its own counter, including a market reached without a battle.
  seedStage(r, 'shop/' + (r.route.path.at(-1) ?? 0), r.rerolls)
  const stock: Offer[] = []
  const extra = (r.heat >= 3 ? 2 : 0) + (r.mutation === 'mint' ? 2 : 0)
  for (let k = 0; k < 2; k++) {
    const valid = r.pool.filter((id) => !reserved(r, id) && !stock.some((o) => o.id === id))
    const n = random(r)
    const tier = n < 0.49 ? 0 : n < 0.8 ? 1 : n < 0.96 ? 2 : 3
    const subset = valid.filter((id) => relics[id].rarity === tier)
    const id = shelfPick(r, subset.length ? subset : valid)
    stock.push({ kind: 'relic', id, cost: relics[id].price + extra })
  }
  const types = ['add', 'enchant', 'remove'] as const
  const firstType = pick(r, types)
  for (const kind of [
    firstType,
    pick(
      r,
      types.filter((t) => t !== firstType),
    ),
  ]) {
    const id = kind === 'enchant' ? Math.floor(random(r) * enchants.length) : 0
    const piece =
      kind === 'add'
        ? {
            id: r.nextId,
            shape: Math.floor(random(r) * shapes.length),
            element: pick(r, [0, 1, 2, 3] as const),
          }
        : undefined
    stock.push({ kind, id, ...(piece ? { piece } : {}), cost: (kind === 'enchant' ? 5 : 3) + extra })
  }
  stock.push({ kind: 'potion', id: Math.floor(random(r) * potions.length), cost: 3 + extra })
  r.shop = stock
  if (first) stageEffects(r, 'onShopEnter')
  return true
}
export function buy(r: Run, index: number, target?: number) {
  const o = r.shop[index]
  if (r.phase !== 'shop' || !o || o.sold || r.gold < o.cost) return false
  const piece = r.deck.find((p) => p.id === target)
  switch (o.kind) {
    case 'relic':
      if (r.relics.length >= slots(r) || o.id >= firstSage || reserved(r, o.id)) return false
      equipRelic(r, grant(o.id, o.cost))
      if (!r.owned.includes(o.id)) r.owned.push(o.id)
      break
    case 'add':
      if (!o.piece) return false
      r.deck.push({ ...o.piece, id: r.nextId++ })
      break
    case 'enchant':
      if (!piece || piece.enchant === enchants[o.id]) return false
      piece.enchant = enchants[o.id]
      break
    case 'remove':
      if (!piece || r.deck.length <= 1) return false
      r.deck = r.deck.filter((p) => p !== piece)
      break
    case 'potion':
      if (r.items.length >= potionSlots(r)) return false
      r.items.push(potions[o.id])
      break
  }
  r.gold -= o.cost
  r.spent += o.cost
  o.sold = true
  return true
}
export function sell(r: Run, index: number) {
  const item = r.relics[index]
  if (r.phase !== 'shop' || !item || item.temporary) return false
  removeRelic(r, index)
  pruneBrewing(r)
  r.gold += Math.floor(item.paid / 2)
  r.peakGold = Math.max(r.gold, r.peakGold)
  return true
}
