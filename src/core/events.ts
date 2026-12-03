import { potionSlots, enchants, pick, potions, random, shuffle, type Run } from './model'
import { equipGift, giftOptions } from './route'
import { slots } from './shop'
import { pruneBrewing } from './fusion'
import { removeRelic } from './relicSeats'

type Bargain = { available?: (r: Run) => boolean; take: (r: Run) => void }
const pay = (cost: number, effect: (r: Run) => void): Bargain => ({
  available: (r) => r.gold >= cost,
  take(r) {
    r.gold -= cost
    r.spent += cost
    effect(r)
  },
})
const addLead = (r: Run) => r.deck.push({ id: r.nextId++, shape: 13, element: 3, enchant: 'lead' })
const freeSlot = (r: Run) => r.relics.length < slots(r)
const addPotion = (r: Run) => r.items.push(pick(r, potions))
export const events: Bargain[] = [
  {
    available: (r) => r.relics.some((it) => !it.temporary) && freeSlot(r),
    take(r) {
      removeRelic(r, r.relics.findIndex(it => !it.temporary))
      pruneBrewing(r)
      for (const id of giftOptions(r, 1).slice(0, 2)) equipGift(r, id)
    },
  },
  {
    take(r) {
      r.cellBonus += 3
      addLead(r)
      addLead(r)
    },
  },
  pay(5, (r) => {
    if (random(r) < 0.5) r.gold += 12
  }),
  pay(4, (r) => {
    r.nextSteps += 5
  }),
  {
    available: (r) => r.deck.length >= 3,
    take(r) {
      const ids = shuffle(r, r.deck)
        .slice(0, 2)
        .map((p) => p.id)
      r.deck = r.deck.filter((p) => !ids.includes(p.id))
      r.gold += 6
    },
  },
  {
    take(r) {
      pick(r, r.deck).enchant = 'rainbow'
      r.nextSteps -= 2
    },
  },
  {
    available: (r) => r.items.length > 0,
    take(r) {
      r.items.shift()
      r.gold += 7
    },
  },
  {
    take(r) {
      for (const p of shuffle(r, r.deck).slice(0, 3)) p.element = 0
      r.gold += 3
    },
  },
  {
    take(r) {
      r.cellBonus += 2
      r.nextSteps -= 3
    },
  },
  {
    available: (r) => r.gold >= 7 && freeSlot(r),
    take(r) {
      r.gold -= 7
      r.spent += 7
      equipGift(r, giftOptions(r, 2)[0])
    },
  },
  {
    available: (r) => r.items.length < potionSlots(r),
    take(r) {
      addPotion(r)
      addLead(r)
    },
  },
  pay(3, (r) => {
    const piece = pick(r, r.deck)
    r.deck.push({ ...piece, id: r.nextId++, enchant: 'feather' })
  }),
  {
    take(r) {
      r.gold += 10
      r.nextSteps -= 4
    },
  },
  pay(4, (r) => {
    for (const p of shuffle(r, r.deck).slice(0, 3)) p.enchant = pick(r, enchants)
  }),
  {
    take(r) {
      const p = pick(r, r.deck)
      p.shape = 0
      p.enchant = 'glass'
      r.gold += 2
    },
  },
]
export function eventChoice(r: Run, choice: number) {
  const e = events[r.route.event]
  if (r.phase !== 'event' || !e || r.route.outcome !== undefined || ![0, 1].includes(choice)) return false
  if (choice === 0 && e.available && !e.available(r)) return false
  const gold = r.gold
  const previous = r.deck.map((p) => ({ ...p }))
  const held = r.relics.map((it) => it.id)
  const potionsBefore = r.items.length
  if (choice === 0) e.take(r)
  else r.gold++
  r.route.finds = {
    relics: r.relics.map((it) => it.id).filter((id) => !held.includes(id)),
    pieces: r.deck
      .filter(
        (p) =>
          !previous.some(
            (old) =>
              old.id === p.id &&
              old.shape === p.shape &&
              old.enchant === p.enchant &&
              old.element === p.element,
          ),
      )
      .map((p) => p.id),
    ...(r.items.length > potionsBefore ? { potion: r.items.at(-1) } : {}),
  }
  r.route.accepted = choice === 0
  r.route.outcome = r.gold - gold
  r.eventsDone++
  r.peakGold = Math.max(r.gold, r.peakGold)
  return true
}
