import {
  alchemists,
  bosses,
  hash,
  pick,
  random,
  shuffle,
  type Alchemist,
  type Gem,
  type Result,
  type Run,
  type ScoreStep,
  type Tile,
} from './model'
import { form, shapes } from './shapes'
import { activeSize, cellValue, has, relics, stageEffects, type ScoreContext } from './relics'
import { grant, rollShop, slots } from './shop'

const ringLines = (size: number) => {
  const start = (8 - size) / 2
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => (y + start) * 8 + x + start),
  )
  return [...rows, ...rows.map((_, x) => rows.map((row) => row[x]))]
}
const lines8 = ringLines(8),
  lines6 = ringLines(6)
export const roundLines = (r: Run) => (r.boss === 'narrow' ? lines6 : lines8)
export const level = (r: Run) => Math.floor(r.round / 3) + 1
export const elements = [0, 1, 2, 3] as const
export const basePool = relics.filter((x) => x.id < 38).map((x) => x.id)
export function targetFor(round: number, heat: number, hero: Alchemist) {
  const base =
    300 * Math.pow(1.63, Math.min(7, Math.floor(round / 3))) * [1, 1.2, 1.42][Math.min(round, 23) % 3]
  return (
    Math.round(
      (base *
        (round >= 24 ? 1.5 ** (round - 23) : 1) *
        (heat >= 1 ? 1.15 : 1) *
        (heat >= 8 ? 1.2 : 1) *
        (hero === 'witch' ? 1.25 : 1)) /
        5,
    ) * 5
  )
}
export function newRun(
  seed: number,
  hero: Alchemist = 'apprentice',
  heat = 0,
  daily = '',
  pool = basePool,
  firstRun = false,
): Run {
  if (daily) {
    seed = hash(daily)
    hero = alchemists[seed % 6]
    heat = 0
    pool = relics.map((x) => x.id)
  }
  const r: Run = {
    seed,
    rng: seed,
    hero,
    heat,
    daily,
    rule: daily ? (seed >>> 5) % 3 : -1,
    round: 0,
    phase: 'intro',
    endReason: '',
    endless: false,
    deck: [],
    nextId: 0,
    tray: [],
    board: [],
    relics: [],
    items: [],
    order: [],
    boss: null,
    picky: 0,
    gold: 4,
    target: 0,
    score: 0,
    steps: 20,
    turn: 0,
    combo: 0,
    misses: 0,
    best: 0,
    bestHand: null,
    firstRun: firstRun && !daily,
    maxCombo: 0,
    lines: 0,
    pure: 0,
    placements: 0,
    total: 0,
    peakGold: 4,
    clears: 0,
    spent: 0,
    maxLines: 0,
    bottles: 0,
    owned: [],
    phoenix: false,
    shop: [],
    rerolls: 0,
    reward: 0,
    golden: 0,
    pool: [...pool],
    last: null,
  }
  for (let i = 0; i < 20; i++) {
    const shape = hero === 'minimalist' ? i % 8 : i
    r.deck.push({
      id: r.nextId++,
      shape,
      element: hero === 'smith' && random(r) < 0.55 ? 0 : pick(r, elements),
    })
  }
  if (hero === 'apprentice') r.items.push('hammer')
  if (hero === 'smith') {
    r.relics.push(grant(0, relics[0].price))
    r.owned.push(0)
  }
  if (heat >= 9) {
    r.gold = 2
    r.peakGold = 2
  }
  r.order = shuffle(r, bosses)
  startRound(r)
  return r
}
export function active(r: Run, i: number) {
  return r.boss !== 'narrow' || (i % 8 > 0 && i % 8 < 7 && i > 7 && i < 56)
}
export function stones(r: Run, n: number) {
  const empty = r.board.flatMap((g, i) => (!g && active(r, i) ? [i] : []))
  for (const i of shuffle(r, empty).slice(0, n)) r.board[i] = { element: 4, piece: -1, born: r.turn }
}
export function draw(r: Run) {
  let deck = r.deck
  if (r.boss === 'heavy') {
    const heavy = deck.filter((p) => shapes[p.shape][0].cells.length >= 4)
    deck = heavy.length ? heavy : deck.map((p) => ({ ...p, shape: 13 }))
  }
  const assisted = r.firstRun && r.round < 2
  const small = assisted ? deck.filter((p) => shapes[p.shape][0].cells.length <= 3) : []
  r.tray = Array.from({ length: 3 }, () => ({
    ...pick(r, small.length && random(r) < 0.55 ? small : deck),
    spin: 0,
  }))
  if (assisted && !anyMove(r)) {
    const fitting = deck.filter((p) => fitsSomewhere(r, { ...p, spin: 0 }))
    // A player may have removed every small shape in the shop. Lend a single cell for this draw.
    const piece = fitting.length
      ? pick(r, fitting)
      : { ...pick(r, deck), id: -2, shape: 0, enchant: undefined }
    r.tray[0] = { ...piece, spin: 0 }
  }
}
export function startRound(r: Run) {
  r.phase = 'intro'
  r.boss =
    r.round % 3 === 2 || (r.heat >= 4 && r.round % 3 === 1) ? r.order[Math.floor(r.round / 3) % 8] : null
  r.picky = pick(r, elements)
  r.board = Array(64).fill(null)
  r.score = 0
  r.turn = 0
  r.combo = 0
  r.misses = 0
  r.golden = 0
  r.last = null
  r.shop = []
  r.rerolls = 0
  r.relics = r.relics.filter((it) => !it.temporary)
  r.relics.forEach((it) => (it.charge = 0))
  if (r.hero === 'scholar' && r.relics.length < slots(r)) {
    const id = pick(
      r,
      r.pool.filter((i) => !has(r, i)),
    )
    r.relics.push({ ...grant(id), temporary: true })
    if (!r.owned.includes(id)) r.owned.push(id)
  }
  r.target = targetFor(r.round, r.heat, r.hero)
  r.steps =
    20 +
    (r.hero === 'minimalist' ? 8 : 0) -
    (r.heat >= 2 ? 2 : 0) -
    (r.heat >= 10 ? 2 : 0) +
    (r.rule === 0 ? 2 : 0)
  stageEffects(r, 'onRoundStart')
  stones(r, (r.boss === 'stone' ? 6 : 0) + (r.heat >= 6 ? 2 : 0) + (r.rule === 2 ? 2 : 0))
  draw(r)
}
export function advance(r: Run) {
  if (r.phase === 'won') r.endless = true
  else if (r.phase !== 'shop') return false
  r.round++
  startRound(r)
  return true
}
export function legal(r: Run, t: Tile, x: number, y: number) {
  const s = form(t, r.boss === 'mirror'),
    edge = r.boss === 'narrow' ? 1 : 0
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < edge ||
    y < edge ||
    x + s.w > 8 - edge ||
    y + s.h > 8 - edge
  )
    return false
  return s.cells.every(([cx, cy]) => !r.board[(y + cy) * 8 + x + cx])
}
function fitsSomewhere(r: Run, t: Tile) {
  return r.board.some((_, i) => legal(r, t, i % 8, i >> 3))
}
export function anyMove(r: Run) {
  return r.tray.some((t) => t && fitsSomewhere(r, t))
}
export function visible(r: Run, index: number) {
  return r.boss !== 'mist' || index === r.tray.findIndex(Boolean)
}
export function canTurn(r: Run, t: Tile) {
  return r.hero === 'witch' || t.enchant === 'mirror'
}
export function rotate(r: Run, index: number) {
  const t = r.tray[index]
  if (r.phase !== 'play' || !t || !visible(r, index) || !canTurn(r, t)) return false
  t.spin = (t.spin + 1) % 4
  return true
}
export function comboLimit(r: Run) {
  return r.heat >= 7 ? 2 : 3
}
export function movesUntilBreak(r: Run) {
  return Math.max(1, comboLimit(r) - r.misses, has(r, 12) ? 4 - r.turn : 0)
}
function pureElement(gems: Gem[]): number {
  let e = -1
  for (const g of gems) {
    if (g.enchant === 'rainbow') continue
    if (g.element === 4 || (e !== -1 && e !== g.element)) return -1
    e = g.element
  }
  return e === -1 ? 0 : e
}
const precision = 1_000_000
export const shownMult = (value: number) => Math.round(value * precision) / precision
export function handScore(chips: number, mult: number) {
  return Math.floor((chips * Math.round(mult * precision)) / precision)
}
export function calculate(r: Run, t: Tile, drop: number[], lines: number[][], commit = false): Result {
  const gem: Gem = {
    element: t.element,
    piece: t.id,
    enchant: t.enchant,
    born: r.turn,
    bar: shapes[t.shape][0].bar,
  }
  const gemAt = (i: number) => r.board[i] || gem
  const scored =
    r.boss === 'picky'
      ? lines.filter((l) => l.some((i) => gemAt(i).element === r.picky || gemAt(i).enchant === 'rainbow'))
      : lines
  const indices = scored.flat(),
    cells = indices.map(gemAt),
    pure = scored.map((l) => pureElement(l.map(gemAt))).filter((e) => e >= 0)
  const removed = new Set(lines.flat())
  for (const i of removed) {
    if (gemAt(i).enchant !== 'blast') continue
    for (let y = Math.max(0, (i >> 3) - 1); y <= Math.min(7, (i >> 3) + 1); y++)
      for (let x = Math.max(0, (i % 8) - 1); x <= Math.min(7, (i % 8) + 1); x++) {
        const j = y * 8 + x
        if (r.board[j] || drop.includes(j)) removed.add(j)
      }
  }
  const combo = lines.length
    ? r.combo + 1
    : r.misses + 1 >= comboLimit(r) && !(r.turn < 3 && has(r, 12))
      ? 0
      : r.combo
  const c: ScoreContext = {
    r,
    tile: t,
    cells,
    indices,
    lines: scored,
    cleared: lines.length > 0,
    pure,
    empty: lines.length
      ? activeSize(r) ** 2 - r.board.reduce((n, g) => n + Number(!!g), 0) - drop.length + removed.size
      : 0,
    placed: drop.length,
    combo,
    chips: drop.length + cells.reduce((n, g) => n + cellValue(g, r.turn), 0),
    mult:
      scored.length +
      combo +
      (r.boss === 'drought' ? 0 : pure.length * 2) +
      (r.rule === 1 && t.element === 1 ? 2 : 0),
    scale: 1,
    coins: [...removed].filter((i) => gemAt(i).enchant === 'foil').length,
    goldBonus: 0,
    commit,
  }
  const triggers: number[] = []
  const trace: ScoreStep[] | undefined = commit
    ? [{ id: -1, chips: c.chips, mult: c.mult, coins: c.coins, charged: 0, addMult: 0, factor: 1 }]
    : undefined
  for (const item of r.relics) {
    const def = relics[item.id]
    if (!def.effect || (def.hook !== 'onPlace' && !scored.length)) continue
    const chips = c.chips,
      coins = c.coins,
      base = c.mult,
      scale = c.scale,
      charge = item.charge
    def.effect(c, item)
    if (
      chips !== c.chips ||
      base !== c.mult ||
      scale !== c.scale ||
      coins !== c.coins ||
      charge !== item.charge
    ) {
      triggers.push(item.id)
      trace?.push({
        id: item.id,
        chips: c.chips,
        mult: shownMult(c.mult * c.scale),
        addMult: c.mult - base,
        factor: shownMult(c.scale / scale),
        coins: c.coins,
        charged: item.charge - charge,
      })
    }
  }
  const suppressed = lines.length > 0 && scored.length === 0
  const mult = suppressed ? 0 : shownMult(c.mult * c.scale)
  if (suppressed)
    trace?.forEach((step) => {
      step.mult = 0
    })
  const score = handScore(c.chips, mult)
  if (commit) {
    r.combo = combo
    r.misses = lines.length ? 0 : Math.min(comboLimit(r), r.misses + 1)
    r.golden += c.goldBonus
  }
  return {
    chips: c.chips,
    mult,
    score,
    lines,
    removed: [...removed],
    pure: pure.length,
    perfect: !!lines.length && c.empty === activeSize(r) ** 2,
    triggers,
    coins: c.coins,
    drop,
    trace,
  }
}
export function evaluate(r: Run, t: Tile, x: number, y: number, commit = false) {
  const drop = form(t, r.boss === 'mirror').cells.map(([dx, dy]) => (y + dy) * 8 + x + dx)
  const lines = roundLines(r).filter((l) => l.every((i) => r.board[i] || drop.includes(i)))
  return calculate(r, t, drop, lines, commit)
}
export function checkSpace(r: Run) {
  if (anyMove(r)) return
  if (r.items.includes('phoenix') && !r.phoenix) {
    r.items.splice(r.items.indexOf('phoenix'), 1)
    r.phoenix = true
    r.bottles++
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) r.board[y * 8 + x] = null
    normalizeMist(r)
    if (anyMove(r)) return
  }
  const canRecoverByTurning = r.tray.some(
    (t, index) =>
      t &&
      visible(r, index) &&
      canTurn(r, t) &&
      [1, 2, 3].some((turns) => {
        const turned = { ...t, spin: (t.spin + turns) % 4 }
        return fitsSomewhere(r, turned)
      }),
  )
  if (!r.items.some((p) => p !== 'phoenix') && !canRecoverByTurning) {
    r.phase = 'lost'
    r.endReason = 'full'
  }
}
export function resolveRound(r: Run) {
  if (r.score >= r.target) {
    r.clears++
    const interest = Math.min(
      (r.hero === 'merchant' ? 10 : 5) - (r.heat >= 5 ? 2 : 0),
      Math.floor(r.gold / 5),
    )
    r.reward = 3 + (r.round % 3) + Math.min(5, r.steps) + interest
    stageEffects(r, 'onRoundEnd')
    r.gold += r.reward
    r.peakGold = Math.max(r.gold, r.peakGold)
    r.phase = r.round === 23 ? 'won' : 'shop'
    r.board = Array(64).fill(null)
    if (r.phase === 'shop') rollShop(r, true)
  } else if (r.steps <= 0) {
    r.phase = 'lost'
    r.endReason = 'steps'
  } else checkSpace(r)
}
export function place(r: Run, index: number, x: number, y: number) {
  const t = r.tray[index]
  if (r.phase !== 'play' || !t || !visible(r, index) || !legal(r, t, x, y)) return null
  const result = evaluate(r, t, x, y, true)
  for (const i of result.drop)
    r.board[i] = {
      element: t.element,
      piece: t.id,
      enchant: t.enchant,
      born: r.turn,
      bar: shapes[t.shape][0].bar,
    }
  if (result.score > r.best || (!r.bestHand && result.score === r.best)) {
    r.bestHand = {
      board: r.board.map((g) => g?.element ?? -1),
      drop: result.drop,
      lines: result.lines,
      chips: result.chips,
      mult: result.mult,
      score: result.score,
    }
  }
  const shattered = new Set<number>()
  for (const i of result.removed) {
    const g = r.board[i]
    if (g?.enchant === 'glass') shattered.add(g.piece)
    r.board[i] = null
  }
  for (const id of shattered) {
    if (random(r) < 0.25) {
      r.deck = r.deck.filter((p) => p.id !== id)
      if (!r.deck.length) r.deck.push({ id: r.nextId++, element: pick(r, elements), shape: 0 })
    }
  }
  if (t.enchant === 'lead') stones(r, 1)
  r.tray[index] = null
  r.turn++
  r.placements++
  r.steps -= Number(t.enchant !== 'feather')
  r.gold += result.coins
  if (r.boss === 'greedy' && r.turn % 4 === 0) r.gold = Math.max(0, r.gold - 1)
  r.peakGold = Math.max(r.gold, r.peakGold)
  r.score += result.score
  r.total += result.score
  r.best = Math.max(r.best, result.score)
  r.maxCombo = Math.max(r.maxCombo, r.combo)
  r.lines += result.lines.length
  r.pure += result.pure
  r.maxLines = Math.max(r.maxLines, result.lines.length)
  r.last = result
  if (!r.tray.some(Boolean)) draw(r)
  normalizeMist(r)
  resolveRound(r)
  return result
}
export function normalizeMist(r: Run) {
  if (r.boss !== 'mist') return
  const movable = r.tray.findIndex((t) => t && fitsSomewhere(r, t))
  const first = r.tray.findIndex(Boolean)
  if (movable > first && first >= 0) [r.tray[first], r.tray[movable]] = [r.tray[movable], r.tray[first]]
}
export function useItem(r: Run, index: number, target = 0) {
  if (r.phase !== 'play') return false
  const item = r.items[index]
  if (item === 'turn') {
    const t = r.tray[target]
    if (!t || !visible(r, target)) return false
    t.spin = (t.spin + 1) % 4
  } else if (item === 'hammer' || item === 'bomb') {
    if (!Number.isInteger(target) || target < 0 || target >= 64 || !active(r, target)) return false
    const range = item === 'bomb' ? 1 : 0
    const hit = r.board.flatMap((g, i) =>
      g && Math.abs((i % 8) - (target % 8)) <= range && Math.abs((i >> 3) - (target >> 3)) <= range
        ? [i]
        : [],
    )
    if (!hit.length) return false
    hit.forEach((i) => (r.board[i] = null))
  } else if (item === 'redraw') draw(r)
  else return false
  r.items.splice(index, 1)
  r.bottles++
  normalizeMist(r)
  checkSpace(r)
  return true
}
export function restoreSand(current: Run, previous: Run | null) {
  if (
    !previous ||
    current.phase === 'won' ||
    (current.phase === 'lost' && current.boss) ||
    (current.phase === 'shop' && current.boss) ||
    current.round !== previous.round ||
    !current.items.includes('sand')
  )
    return null
  const r = structuredClone(previous)
  const i = r.items.indexOf('sand')
  if (i < 0) return null
  r.items.splice(i, 1)
  r.bottles++
  return r
}
