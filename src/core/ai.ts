import { accessible, camp, collect, nodeKind } from './route'
import { eventChoice } from './events'
import { advance, blastCenter, chooseNode, calculate, canTurn, place, visible, roundLines, useItem } from './game'
import { form, type Shape } from './shapes'
import { buy, rollShop, sell, slots } from './shop'
import { enchants, fuseLength, growthAt, hash, random, type NodeKind, type Run } from './model'
import { firstSage, fuse, paired, partnerRecipe, readyToFuse, recipes } from './fusion'
const counts = Array.from({ length: 256 }, (_, i) => i.toString(2).replaceAll('0', '').length)
type Position = { x: number; y: number; drop: number[]; rows: [number, number][]; cols: [number, number][] }
const positions = new WeakMap<Shape, Position[][]>()
function options(s: Shape, narrow: boolean) {
  let table = positions.get(s)
  if (!table) {
    table = [[], []]
    for (let edge = 0; edge <= 1; edge++)
      for (let y = edge; y + s.h <= 8 - edge; y++)
        for (let x = edge; x + s.w <= 8 - edge; x++) {
          const drop = s.cells.map(([dx, dy]) => (dy + y) * 8 + x + dx)
          const cols = new Map<number, number>()
          for (const i of drop) cols.set(i % 8, (cols.get(i % 8) || 0) + 1)
          table[edge].push({ x, y, drop, rows: s.rows.map((m, k) => [y + k, m << x]), cols: [...cols] })
        }
    positions.set(s, table)
  }
  return table[+narrow]
}
export function bestMove(r: Run) {
  const narrow = r.boss === 'narrow',
    edge = +narrow,
    size = 8 - edge * 2,
    full = narrow ? 126 : 255
  const masks = Array<number>(8).fill(0),
    cols = Array<number>(8).fill(0),
    lines = roundLines(r)
  r.board.forEach((g, i) => {
    if (g) {
      masks[i >> 3] |= 1 << i % 8
      cols[i % 8]++
    }
  })
  let best: { index: number; x: number; y: number; spin: number } | null = null,
    bestValue = -Infinity
  const growing = r.hero === 'gardener' ? r.board.map(g => growthAt(g, r.turn)) : undefined
  const armed = r.hero === 'sapper' && r.fuse === fuseLength
  for (let index = 0; index < r.tray.length; index++) {
    const t = r.tray[index]
    if (!t || !visible(r, index)) continue
    for (let turn = 0; turn < (canTurn(r, t) ? 4 : 1); turn++) {
      const tile = turn ? { ...t, spin: (t.spin + turn) % 4 } : t,
        shape = form(tile, r.boss === 'mirror')
      let plain: number | undefined
      for (const p of options(shape, narrow)) {
        let blocked = false
        for (const [y, m] of p.rows)
          if (masks[y] & m) {
            blocked = true
            break
          }
        if (blocked) continue
        let fit = 0
        let clears: number[][] | undefined
        for (const [y, m] of p.rows) {
          const v = masks[y] | m
          if (v === full) (clears ??= []).push(lines[y - edge])
          fit += counts[m] * (counts[masks[y]] + 0.45 * counts[m])
          fit +=
            1.6 *
            (counts[(m << 1) & masks[y]] +
              counts[(m >> 1) & masks[y]] +
              Number(!!(m & (1 << edge))) +
              Number(!!(m & (1 << (7 - edge)))))
          fit +=
            1.6 *
            (counts[m & (y === edge ? full : masks[y - 1])] +
              counts[m & (y === 7 - edge ? full : masks[y + 1])])
        }
        for (const [x, n] of p.cols) {
          if (cols[x] + n === size) (clears ??= []).push(lines[size + x - edge])
          fit += n * (cols[x] + n * 0.45)
        }
        const result = clears || armed
          ? calculate(r, tile, p.drop, clears ?? [], false, armed ? blastCenter(r, tile, p.x, p.y) : undefined)
          : undefined
        const score = result
          ? result.score
          : (plain ??= calculate(r, tile, p.drop, []).score)
        // Prefer keeping soon-to-bloom gems where a line can still reach them.
        const tending = growing && clears && score < r.target - r.score
          ? result!.removed.reduce((sum, i) => sum - (growing[i] === 1 || growing[i] === 2 ? 7 : 0), 0)
          : 0
        const freed = armed && result ? result.removed.length - p.drop.length : 0
        const value =
          fit +
          tending + freed * 6 +
          shape.cells.length * 3 +
          (r.hero === 'weaver' && tile.element !== r.lastElement ? 8 : 0) +
          Math.log2(1 + score) * 3 +
          Math.min(r.target - r.score, score) * 0.055 +
          (clears?.length || 0) * 58
        if (value > bestValue) {
          bestValue = value
          best = { index, x: p.x, y: p.y, spin: tile.spin }
        }
      }
    }
  }
  return best
}
const ranks = [
  1, 4, 7, 8, 2, 14, 5, 5, 8, 7, 11, 1, 1, 6, 7, 6, 6, 8, 8, 4, 4, 10, 4, 4, 5, 3, 4, 5, 10, 7, 13, 6, 10, 8,
  6, 5, 4, 8, 15, 11, 10, 6, 5, 6, 5, 6, 8, 8, 6, 6, 3, 6, 8, 5, 7, 9, 6, 7, 8, 5, 7, 5, 4, 7, 7, 9, 5, 12,
  13, 12, 12, 11,
  13, 12, 13, 14, 16, 13, 15, 14, 13, 7, 12, 16,
]
// The placement search already prices enchantments, pure lines and free rotation.
function rank(r: Run, id: number) {
  const synergy =
    (r.hero === 'minimalist' && [7, 31, 60].includes(id)) ||
    (r.hero === 'engraver' && [25, 27, 44, 48].includes(id)) ||
    (r.hero === 'weaver' && [43, 55].includes(id)) ||
    (r.hero === 'smith' && [19, 42, 63].includes(id)) ||
    (r.hero === 'merchant' && [5, 29].includes(id))
  return ranks[id] + (synergy ? 4 : 0)
}
function aiFuse(r: Run) {
  recipes.forEach(([a, b], i) => {
    if (readyToFuse(r, i) && rank(r, firstSage + i) + 6 > (rank(r, a) + rank(r, b)) * 0.75)
      fuse(r, i)
  })
}
function partnerBonus(r: Run, id: number) {
  const recipe = partnerRecipe(r, id)
  if (recipe < 0) return id === 4 || id === 6 ? 2 : 0
  return recipe === 11 ? 2 : 8
}
const offerRank = (r: Run, id: number, fusion: boolean) =>
  rank(r, id) + (fusion ? partnerBonus(r, id) : 0)
const heldRank = (r: Run, id: number, fusion: boolean) =>
  rank(r, id) + (fusion && recipes.some(([a, b], i) => (id === a || id === b) && paired(r, i)) ? 4 : 0)

export function aiTravel(r: Run, offered: Set<number>, fusion = true) {
  if (fusion) aiFuse(r)
  if (r.phase === 'route') {
    const choices = r.route.rows[r.route.path.length]
    const value: Record<NodeKind, number> = {
      small: 5,
      large: 4,
      boss: 10,
      chest: r.relics.length < slots(r) ? 9 : 6,
      shop: r.gold >= 13 ? 8 : 2,
      camp: r.deck.length > 16 ? 6 : 5,
      elite: r.round > 2 && r.relics.length < slots(r) ? 8 : 3,
      event: 6,
    }
    const decision = { rng: hash(r.seed + '/choice/' + r.round + '/' + r.route.path.join(',')) }
    const candidates = choices.map((kind, i) => ({ i, weight: value[kind] + random(decision) * 3 }))
    const next = candidates.filter((c) => accessible(r.route, c.i)).sort((a, b) => b.weight - a.weight)[0]
    chooseNode(r, next.i)
  } else if (r.phase === 'reward') {
    r.route.gifts.forEach((id) => offered.add(id))
    const id = [...r.route.gifts].sort((a, b) => offerRank(r, b, fusion) - offerRank(r, a, fusion))[0]
    const worst = r.relics.map((it, i) => ({ i, rank: heldRank(r, it.id, fusion) })).sort((a, b) => a.rank - b.rank)[0]
    const coins = r.relics.length >= slots(r) && nodeKind(r) === 'chest' && worst.rank >= offerRank(r, id, fusion)
    collect(r, coins ? -1 : id, worst?.i)
  } else if (r.phase === 'event') {
    if (r.route.outcome !== undefined) advance(r)
    else if (!eventChoice(r, 0)) eventChoice(r, 1)
  } else if (r.phase === 'camp') {
    if (r.deck.length > 16)
      camp(
        r,
        [...r.deck]
          .sort((a, b) => b.shape - a.shape)
          .slice(0, 2)
          .map((p) => p.id),
      )
    else camp(r, [r.deck.find((p) => p.enchant !== r.route.enchant)!.id])
  }
}
export function aiShop(r: Run, visit?: (r: Run) => void, fusion = true) {
  if (fusion) aiFuse(r)
  let rolls = 0
  do {
    visit?.(r)
    for (const o of r.shop.filter((o) => o.kind === 'relic').sort((a, b) =>
      ranks[b.id] - ranks[a.id] + (fusion ? partnerBonus(r, b.id) - partnerBonus(r, a.id) : 0))) {
      if (r.gold < o.cost || (r.hero === 'scholar' && r.relics.length === slots(r) - 1 && offerRank(r, o.id, fusion) < 7)) continue
      if (r.relics.length >= slots(r)) {
        let worst = -1
        for (let i = 0; i < r.relics.length; i++)
          if (!r.relics[i].temporary && (worst < 0 || heldRank(r, r.relics[i].id, fusion) < heldRank(r, r.relics[worst].id, fusion)))
            worst = i
        if (worst < 0 || heldRank(r, r.relics[worst].id, fusion) >= offerRank(r, o.id, fusion)) continue
        sell(r, worst)
      }
      buy(r, r.shop.indexOf(o))
    }
    for (const o of r.shop) {
      if (
        o.kind === 'enchant' &&
        r.gold >= o.cost + 8 &&
        ['feather', 'seed', 'mirror', 'glass'].includes(enchants[o.id])
      ) {
        const p = r.deck.filter((p) => !p.enchant).sort((a, b) => b.shape - a.shape)[0]
        if (p) buy(r, r.shop.indexOf(o), p.id)
      }
      if (o.kind === 'potion' && r.gold > 15 && [1, 2, 3, 5].includes(o.id)) buy(r, r.shop.indexOf(o))
    }
  } while (++rolls < 3 && r.gold > (r.hero === 'merchant' ? 35 : 18) && rollShop(r))
}
export function aiStep(r: Run) {
  const m = bestMove(r)
  if (m) {
    r.tray[m.index]!.spin = m.spin
    return place(r, m.index, m.x, m.y)!
  }
  for (const p of ['bomb', 'redraw', 'hammer', 'chisel', 'pebble', 'turn'] as const) {
    const i = r.items.indexOf(p)
    if (i < 0) continue
    const occupied = r.board.findIndex(Boolean)
    if (
      useItem(
        r,
        i,
        p === 'bomb' ? 27 : p === 'hammer' || p === 'chisel' ? occupied : r.tray.findIndex(Boolean),
      )
    )
      return true
  }
  r.phase = 'lost'
  r.endReason = 'full'
  return false
}
