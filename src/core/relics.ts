import type { Run, Tile, Gem, Relic } from './model'
export interface ScoreContext {
  r: Run
  tile: Tile
  cells: Gem[]
  indices: number[]
  lines: number[][]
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
const entries: [Hook, number, Effect?, StageEffect?][] = [
  ['onLineScored', 1, addMult((c) => 4 * c.pure.filter((e) => e === 0).length)],
  [
    'onCellScored',
    0,
    addChips((c) =>
      c.indices.reduce(
        (n, i, k) => n + (edgeCount(c.r, i) === 2 ? 2 * cellValue(c.cells[k], c.r.turn) : 0),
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
  ['onPlace', 1, addMult((c) => Math.floor(c.r.gold / 10))],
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
  ['onClear', 1, addMult((c) => c.lines.filter((l) => l[0] % 8 === l[1] % 8).length * 3)],
  ['onClear', 0, addMult((c) => c.lines.filter((l) => l[0] >> 3 === l[1] >> 3).length * 2)],
  ['onPlace', 0, addChips((c) => (c.tile.element === 0 ? 12 : 0))],
  ['onClear', 1, multiply((c) => (c.lines.length >= 3 ? 2.5 : 1))],
  ['onClear', 1, addMult((c) => (c.empty >= 32 ? 3 : 0))],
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
  ['onClear', 2, multiply((c) => (c.r.boss ? 1.8 : 1))],
  ['onPlace', 1, addChips((c) => Math.floor(c.r.gold / 3))],
  ['onClear', 2, multiply((c) => (c.lines.length === 1 ? 1.75 : 1))],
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
  ['onPlace', 3, multiply((c) => (c.r.relics.length >= 4 ? 2.2 : 1))],
  ['onClear', 3, multiply((c) => (c.r.tray.filter(Boolean).length === 1 ? 3 : 1))],
  ['onClear', 2, addMult((c) => c.lines.length * ((c.r.round % 3) + 2))],
  ['onPlace', 2, addChips((c) => c.placed * ((c.r.round % 3) + 2))],
]
export const relics: RelicDef[] = entries.map(([hook, rarity, effect, stageEffect], id) => ({
  id,
  hook,
  rarity,
  effect,
  stageEffect,
  price: [4, 6, 8, 12][rarity],
}))
export function stageEffects(r: Run, hook: StageHook) {
  for (const item of r.relics) {
    const def = relics[item.id]
    if (def.hook === hook) def.stageEffect?.(r)
  }
}
export function activeSize(r: Run) {
  return r.boss === 'narrow' ? 6 : 8
}
function edgeCount(r: Run, i: number) {
  const edge = r.boss === 'narrow' ? 1 : 0,
    x = i % 8,
    y = i >> 3
  return Number(x === edge || x === 7 - edge) + Number(y === edge || y === 7 - edge)
}
export function has(r: Run, id: number) {
  return r.relics.some((i) => i.id === id)
}
export function cellValue(g: Gem, turn: number) {
  return (
    (5 + (g.enchant === 'lead' ? 15 : 0) + (g.enchant === 'seed' ? Math.max(0, turn - g.born) : 0)) *
    (g.enchant === 'glass' ? 2 : 1)
  )
}
