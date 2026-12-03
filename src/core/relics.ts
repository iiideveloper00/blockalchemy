import { potionSlots, boardWidth, type Run, type Tile, type Gem, type Relic } from './model'
import { firstSage } from './fusion'
export interface ScoreContext {
  r: Run
  tile: Tile
  cells: Gem[]
  indices: number[]
  lines: number[][]
  scored: number[][]
  cleared: boolean
  pure: number[]
  empty: number
  placed: number
  combo: number
  chips: number
  mult: number
  scale: number
  coins: number
  goldBonus: number
  commit: boolean
}
type Hook =
  | 'onPlace'
  | 'onClear'
  | 'onLineScored'
  | 'onCellScored'
  | 'passive'
  | 'onRoundStart'
  | 'onRoundEnd'
  | 'onShopEnter'
type Effect = (c: ScoreContext, item: Relic) => void
type StageHook = 'onRoundStart' | 'onRoundEnd' | 'onShopEnter'
type StageEffect = (run: Run) => void
export type RelicDef = {
  id: number
  hook: Hook
  rarity: number
  price: number
  effect?: Effect
  stageEffect?: StageEffect
}
const count = (c: ScoreContext, e: number) => c.cells.reduce((n, g) => n + Number(g.element === e), 0)
const addChips =
  (amount: (c: ScoreContext) => number): Effect =>
  (c) => {
    c.chips += amount(c)
  }
const addMult =
  (amount: (c: ScoreContext) => number): Effect =>
  (c) => {
    c.mult += amount(c)
  }
const multiply =
  (factor: (c: ScoreContext) => number): Effect =>
  (c) => {
    c.scale *= factor(c)
  }
// Published trials have fixed score certificates and replay using their original two scoring constants.
const entries: [Hook, number, Effect?, StageEffect?][] = [
  ['onLineScored', 1, addMult((c) => 4 * c.pure.filter((e) => e === 0).length)],
  [
    'onCellScored',
    0,
    addChips((c) =>
      c.indices.reduce(
        (n, i, k) =>
          n + (edgeCount(c.r, i) === 2 ? 2 * (cellValue(c.cells[k], c.r.turn) + c.r.cellBonus) : 0),
        0,
      ),
    ),
  ],
  [
    'onPlace',
    0,
    (c, it) => {
      if (c.cleared) c.mult += it.charge
      if (c.commit) it.charge = c.cleared ? 0 : it.charge + 1
    },
  ],
  ['onClear', 1, multiply((c) => (c.lines.length === 2 ? 2 : 1))],
  ['onClear', 3, multiply((c) => (c.lines.length >= 4 ? 4 : 1))],
  ['onPlace', 1, addMult((c) => Math.min(3, Math.floor(c.r.gold / 10)))],
  [
    'onClear',
    2,
    (c) => {
      if (c.empty === activeSize(c.r) ** 2) {
        c.scale *= 5
        c.coins += 5
      }
    },
  ],
  ['onPlace', 0, addChips((c) => (c.placed <= 2 ? 30 : 0))],
  ['onCellScored', 0, addChips((c) => c.cells.filter((g) => g.bar).length * 10)],
  ['onClear', 2, multiply((c) => (c.combo >= 5 ? 1.5 * 1.1 ** Math.min(40, c.combo - 5) : 1))],
  [
    'onLineScored',
    2,
    multiply((c) =>
      c.lines.some(
        (line) =>
          new Set(line.map((i) => c.cells[c.indices.indexOf(i)].element).filter((e) => e < 4)).size === 4,
      )
        ? 3
        : 1,
    ),
  ],
  ['onCellScored', 0, addChips((c) => count(c, 4) * 15)],
  ['passive', 0],
  ['onPlace', 1, multiply((c) => (c.r.steps <= 3 ? 2 : 1))],
  [
    'onCellScored',
    1,
    (c) => {
      const n = count(c, 3)
      c.chips += 3 * n
      const metalCells = new Set(c.indices.filter((_, k) => c.cells[k].element === 3))
      c.goldBonus = Math.min(5 - c.r.golden, metalCells.size)
      c.coins += c.goldBonus
    },
  ],
  ['onPlace', 0, addMult((c) => (c.tile.element === 1 ? 2 : 0))],
  ['onCellScored', 0, addChips((c) => count(c, 2) * 4)],
  ['onClear', 1, addMult((c) => c.lines.filter((l) => l[1] !== l[0] + 1).length * 3)],
  ['onClear', 0, addMult((c) => c.lines.filter((l) => l[1] === l[0] + 1).length * 2)],
  ['onPlace', 0, addChips((c) => (c.tile.element === 0 ? 12 : 0))],
  ['onClear', 1, multiply((c) => (c.lines.length >= 3 ? 2.5 : 1))],
  ['onClear', 1, addMult((c) => (c.empty >= 32 ? (c.r.sockets ? 3 : 2) : 0))],
  ['onPlace', 1, addMult((c) => (c.r.gold < 6 ? 4 : 0))],
  ['onClear', 2, multiply((c) => (c.pure.length ? 2.5 : 1))],
  ['onPlace', 0, addChips((c) => (c.placed >= 4 ? 15 : 0))],
  ['onCellScored', 0, addChips((c) => c.cells.filter((g) => g.enchant).length * 8)],
  [
    'onClear',
    1,
    (c) => {
      if (c.combo % 3 === 0) c.coins += 3
    },
  ],
  ['onPlace', 1, addMult((c) => (c.tile.enchant ? 4 : 0))],
  ['onClear', 2, multiply((c) => (c.r.boss ? 1.5 : 1))],
  ['onPlace', 1, addChips((c) => Math.floor(c.r.gold / 3))],
  ['onClear', 2, multiply((c) => (c.lines.length === 1 ? (c.r.sockets ? 1.75 : 1.35) : 1))],
  ['onPlace', 0, addMult((c) => (c.placed === 3 ? 3 : 0))],
  ['onClear', 1, addChips((c) => Math.min(8, c.combo) * 8)],
  ['onPlace', 2, multiply((c) => (c.r.turn % 4 === 3 ? 2.5 : 1))],
  [
    'onRoundStart',
    0,
    undefined,
    (r) => {
      r.steps += 2
    },
  ],
  [
    'onRoundEnd',
    1,
    undefined,
    (r) => {
      r.reward += 3
    },
  ],
  [
    'onShopEnter',
    1,
    undefined,
    (r) => {
      r.shop[0].cost = Math.max(1, r.shop[0].cost - 3)
    },
  ],
  ['onCellScored', 1, addChips((c) => c.indices.filter((i) => edgeCount(c.r, i) > 0).length * 5)],
  ['onPlace', 3, multiply((c) => (c.r.relics.length >= 4 ? 1.3 : 1))],
  ['onClear', 3, multiply((c) => (c.r.tray.filter(Boolean).length === 1 ? 3 : 1))],
  ['onClear', 2, addMult((c) => c.lines.length * (c.r.round % 3 === 0 ? 1 : 2))],
  ['onPlace', 2, addChips((c) => c.placed * ((c.r.round % 3) + 2))],
  [
    'onPlace',
    1,
    (c, it) => {
      if (c.lines.length) {
        c.chips += it.charge
        if (c.commit) it.charge = 0
      } else if (!c.cleared && c.tile.element === 0 && c.commit) it.charge += 4
    },
  ],
  [
    'onPlace',
    1,
    addMult((c) => (c.tile.element === 1 && c.r.lastElement >= 0 && c.r.lastElement !== 1 ? 3 : 0)),
  ],
  ['onClear', 1, addChips((c) => (c.tile.element === 2 ? 4 * c.r.deck.filter((p) => p.enchant).length : 0))],
  [
    'onClear',
    1,
    (c) => {
      if (c.tile.element === 3) c.coins += 3
    },
  ],
  ['onClear', 2, multiply((c) => (count(c, 0) && count(c, 2) ? 1.6 : 1))],
  ['onClear', 1, addMult((c) => (count(c, 1) ? (potionSlots(c.r) - c.r.items.length) * 3 : 0))],
  ['onClear', 1, addChips((c) => (count(c, 2) && c.cells.some((g) => g.enchant) ? 35 : 0))],
  ['onPlace', 2, multiply((c) => (c.tile.element === 3 && c.r.lastElement === 3 ? 2 : 1))],
  ['onClear', 1, addMult((c) => (c.tile.element === 0 ? count(c, 4) * 3 : 0))],
  [
    'onRoundStart',
    1,
    undefined,
    (r) => {
      if (r.deck.filter((p) => p.element === 1).length >= 5) r.steps += 3
    },
  ],
  [
    'onCellScored',
    1,
    addChips((c) =>
      c.cells.reduce((n, g) => n + (g.element === 2 ? Math.min(6, c.r.turn - g.born) * 2 : 0), 0),
    ),
  ],
  [
    'onRoundEnd',
    1,
    undefined,
    (r) => {
      if (r.boss) r.reward += 8
    },
  ],
  ['onPlace', 1, addMult((c) => (c.r.deck.length <= 16 ? 4 : 0))],
  ['onClear', 2, multiply((c) => (c.r.lastElement >= 0 && c.tile.element !== c.r.lastElement ? 1.45 : 1))],
  ['onPlace', 0, addChips((c) => (c.r.turn === 0 ? 40 : 0) + (c.r.steps === 1 ? 80 : 0))],
  ['onClear', 2, addMult((c) => Math.min(6, c.r.bottles))],
  ['onClear', 2, addChips((c) => (c.indices.length - new Set(c.indices).size) * 50)],
  ['onPlace', 0, addMult((c) => (!c.cleared && c.r.tray.filter(Boolean).length === 1 ? 4 : 0))],
  ['onClear', 1, addMult((c) => (!c.tile.enchant && c.placed <= 2 ? 6 : 0))],
  [
    'onRoundStart',
    0,
    undefined,
    (r) => {
      if (!r.items.length) r.items.push('redraw')
    },
  ],
  [
    'onCellScored',
    0,
    (c) => {
      c.coins += 2 * count(c, 4)
    },
  ],
  [
    'onPlace',
    1,
    (c) => {
      if (c.placed >= 5) {
        if (c.lines.length) c.mult += 4
        else if (!c.cleared) c.chips += 20
      }
    },
  ],
  [
    'onClear',
    1,
    (c) => {
      if (c.empty >= 48) {
        c.coins += 2
        c.chips += 16
      }
    },
  ],
  ['onClear', 2, multiply((c) => (c.combo % 2 === 0 ? 1.8 : 1))],
  [
    'onShopEnter',
    0,
    undefined,
    (r) => {
      r.gold += 2
      r.peakGold = Math.max(r.gold, r.peakGold)
    },
  ],
  ['onClear', 3, addChips((c) => 12 * (4 - c.r.tray.filter(Boolean).length))],
  [
    'onRoundStart',
    3,
    undefined,
    (r) => {
      r.steps = Math.max(1, r.steps - 3)
    },
  ],
  ['onClear', 3, addMult(c => c.pure.length)],
  ['passive', 3],
  [
    'onRoundStart',
    3,
    addChips(c => Math.min(48, 18 * c.r.board.filter(g => g?.element === 4).length)),
    (r) => {
      if (r.items.length < potionSlots(r)) r.items.push('bomb')
    },
  ],
  ['onPlace', 3, (c) => {
    if (c.tile.element === 0) c.chips += 27
    c.mult += 8 * c.pure.filter(e => e === 0).length
  }],
  ['onPlace', 3, (c) => {
    if (c.tile.element !== 1) return
    c.mult += 4.5
    if (c.r.lastElement >= 0 && c.r.lastElement !== 1) c.scale *= 1.3
  }],
  ['onCellScored', 3, addChips(c => c.cells.reduce(
    (total, g) => total + (g.element === 2 ? 5 + 2 * Math.min(8, c.r.turn - g.born) : 0), 0))],
  ['onPlace', 3, (c) => {
    c.chips += 8 * count(c, 3)
    if (c.scored.length && c.tile.element === 3) {
      c.goldBonus = Math.min(15 - c.r.golden, 5)
      c.coins += c.goldBonus
    }
    c.scale *= 1 + 0.1 * Math.min(4, Math.floor(c.r.gold / 10))
  }],
  ['onClear', 3, (c) => {
    c.mult += 2.75 * c.scored.length
    const across = c.scored.filter(l => l[1] === l[0] + 1).length
    if (across && across < c.scored.length) c.scale *= 2
  }],
  ['onClear', 3, multiply(c => c.scored.length >= 3 ? 3.5 : c.scored.length === 2 ? 2.6 : 1)],
  ['onClear', 3, addChips(c => 10 * Math.min(11, c.combo))],
  ['onPlace', 3, (c) => {
    if (c.placed > 2) return
    c.chips += 55
    if (c.scored.length) c.mult += 8
  }],
  ['onPlace', 3, (c) => {
    if (c.placed >= 4) c.chips += c.placed >= 5 ? 45 : 30
    if (c.placed >= 5 && c.scored.length) c.mult += 7
  }],
  ['onCellScored', 3, (c) => {
    const stones = count(c, 4)
    c.chips += 25 * stones
    c.coins += 3 * stones
  }],
  ['onClear', 3, (c) => {
    if (c.scored.length >= 4) c.scale *= 6
    if (c.empty === activeSize(c.r) ** 2) {
      c.scale *= 8
      c.coins += 9
    }
  }],
  ['onClear', 3, multiply(c =>
    (c.combo >= 3 ? 1.5 * 1.1 ** Math.min(40, c.combo - 3) : 1) * (c.combo % 2 === 0 ? 1.85 : 1))],
]
export const relics: RelicDef[] = entries.map(([hook, rarity, effect, stageEffect], id) => ({
  id,
  hook,
  rarity,
  effect,
  stageEffect,
  price: [4, 6, 8, 12][rarity],
}))
export const randomRelics = relics.slice(0, firstSage).map(({ id }) => id)
export function stageEffects(r: Run, hook: StageHook) {
  for (const item of r.relics) {
    const def = relics[item.id]
    if (def.hook === hook) def.stageEffect?.(r)
  }
}
export function activeSize(r: Run) {
  return r.boss === 'narrow' ? 6 : boardWidth(r)
}
function edgeCount(r: Run, i: number) {
  const edge = r.boss === 'narrow' ? 1 : 0,
    width = boardWidth(r),
    x = i % width,
    y = Math.floor(i / width)
  return Number(x === edge || x === width - 1 - edge) + Number(y === edge || y === width - 1 - edge)
}
export const themesByElement = [
  [0, 19, 42, 46, 50, 63, 72],
  [15, 43, 47, 51, 64, 73],
  [16, 44, 48, 52, 60, 74],
  [14, 29, 45, 49, 53, 66, 75],
]
export const relicElement = (id: number) => themesByElement.findIndex((group) => group.includes(id))
export function setCounts(r: Run) {
  return themesByElement.map((group) => r.relics.filter((it) => group.includes(it.id)).length)
}
export function has(r: Run, id: number) {
  return r.relics.some((i) => i.id === id)
}
export function cellValue(g: Gem, turn: number) {
  return (
    (5 +
      (g.enchant === 'moss' && turn - g.born >= 2 ? 10 : 0) +
      (g.enchant === 'lead' ? 15 : 0) +
      (g.enchant === 'seed' ? Math.max(0, turn - g.born) : 0)) *
    (g.enchant === 'glass' ? 2 : 1)
  )
}
