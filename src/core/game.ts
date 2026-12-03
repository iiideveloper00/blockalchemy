import { gemCode, packBoard, remember } from './replay'
import {
  dailyHeroes,
  fuseLength,
  growthAt,
  boardWidth,
  bosses,
  enchants,
  hash,
  pick,
  random,
  RULES_VERSION,
  seedStage,
  shuffle,
  type Alchemist,
  type Gem,
  type Result,
  type Run,
  type ScoreStep,
  type Tile,
} from './model'
import { form, shapes } from './shapes'
import { activeSize, cellValue, has, randomRelics, relics, stageEffects, type ScoreContext } from './relics'
import { brew, firstSage, materials, reserved } from './fusion'
import { equipRelic, removeRelic } from './relicSeats'
import { accessible, chart, campEnchant, giftOptions, nodeKind } from './route'
import { events } from './events'
import { themesByElement } from './relics'
import { grant, rollShop, slots } from './shop'

const ringLines = (size: number, width = 8) => {
  const start = (width - size) / 2
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => (y + start) * width + x + start),
  )
  return [...rows, ...rows.map((_, x) => rows.map((row) => row[x]))]
}
const lines8 = ringLines(8),
  lines6 = ringLines(6),
  lines9 = ringLines(9, 9)
export const roundLines = (r: Run) => (r.boss === 'narrow' ? lines6 : boardWidth(r) === 9 ? lines9 : lines8)
export const level = (r: Run) => Math.floor(r.round / 3) + 1
export const elements = [0, 1, 2, 3] as const
export const basePool = randomRelics.filter(id => id < 38 || id >= 42)
export function targetFor(round: number, heat: number, hero: Alchemist) {
  const base =
    300 * Math.pow(1.39, Math.min(7, Math.floor(round / 3))) * [1, 1.2, 1.42][Math.min(round, 23) % 3]
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.round(
      (base *
        (round >= 24 ? 1.5 ** (round - 23) : 1) *
        (heat >= 1 ? 1.05 : 1) *
        (heat >= 6 ? 1.09 : heat >= 4 ? 1.02 : 1) *
        (heat >= 10 ? 1.1 : heat >= 8 ? 1.07 : 1) *
        (hero === 'witch' ? 1.25 : hero === 'gardener' ? 1.1 : hero === 'sapper' ? 1.05 : 1)) /
        5,
    ) * 5,
  )
}
export function newRun(
  seed: number,
  hero: Alchemist = 'apprentice',
  heat = 0,
  daily = '',
  pool = basePool,
  firstRun = false,
  mutation?: Run['mutation'],
  festival?: Run['festival'],
): Run {
  if (daily) {
    seed = hash(daily)
    hero = dailyHeroes[seed % dailyHeroes.length]
    heat = 0
    pool = randomRelics
  }
  const startingGold = (hero === 'merchant' ? 6 : 4) - (heat >= 9 ? 2 : 0)
  const r: Run = {
    deal: { version: RULES_VERSION, draw: 0, scores: {} },
    seed,
    rng: seed,
    ...(festival ? { festival: { ...festival } } : {}),
    ...(mutation ? { mutation } : {}),
    hero,
    heat,
    daily,
    rule: daily ? (seed >>> 5) % 3 : -1,
    round: 0,
    phase: 'route',
    route: chart(seed, 1),
    cellBonus: 0,
    nextSteps: 0,
    lastElement: -1,
    eliteWins: 0,
    eventsDone: 0,
    endlessBase: 0,
    endlessEntry: 0,
    previousEndless: { floor: 0, score: 0 },
    xpAwarded: 0,
    endReason: '',
    endless: false,
    deck: [],
    nextId: 0,
    tray: [],
    board: Array(64).fill(null),
    relics: [],
    items: [],
    order: [],
    boss: null,
    picky: 0,
    gold: startingGold,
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
    peakGold: startingGold,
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
    pool: pool.filter(id => id < firstSage),
    last: null,
  }
  for (let i = 0; i < 20; i++) {
    const shape = hero === 'minimalist' ? i % 8 : i
    r.deck.push({
      id: r.nextId++,
      shape,
      ...(hero === 'engraver' ? { enchant: pick(r, enchants) } : {}),
      element: hero === 'smith' && random(r) < 0.64 ? 0 : pick(r, elements),
    })
  }
  if (hero === 'apprentice') r.items.push('hammer')
  if (hero === 'smith') {
    r.relics.push(grant(0, relics[0].price))
    r.owned.push(0)
  }
  r.order = [...shuffle(r, bosses.slice(0, -2)).slice(0, 7), pick(r, bosses.slice(-2))]
  return r
}
export function active(r: Run, i: number) {
  return r.boss !== 'narrow' || (i % 8 > 0 && i % 8 < 7 && i > 7 && i < 56)
}
export function stones(r: Run, n: number) {
  const empty = r.board.flatMap((g, i) => (!g && active(r, i) ? [i] : []))
  for (const i of shuffle(r, empty).slice(0, n)) r.board[i] = { element: 4, piece: -1, born: r.turn }
}
export function draw(r: Run, fillOnly = false) {
  if (r.deal) seedStage(r, 'tray', r.deal.draw++)
  let deck = r.deck
  if (r.boss === 'heavy' || r.boss === 'leviathan') {
    const heavy = deck.filter((p) => shapes[p.shape][0].cells.length >= 4)
    deck = heavy.length ? heavy : deck.map((p) => ({ ...p, shape: 13 }))
  }
  const assisted = r.firstRun && r.round < 2
  const small = assisted ? deck.filter((p) => shapes[p.shape][0].cells.length <= 3) : []
  const held = fillOnly ? r.tray.slice() : []
  r.tray = Array.from(
    { length: 3 },
    (_, index) =>
      (fillOnly && r.tray[index]) || {
        ...pick(r, small.length && random(r) < 0.55 ? small : deck),
        spin: 0,
      },
  )
  if (assisted && !anyMove(r)) {
    const fitting = deck.filter((p) => fitsSomewhere(r, { ...p, spin: 0 }))
    // A player may have removed every small shape in the shop. Lend a single cell for this draw.
    const piece = fitting.length ? pick(r, fitting) : { element: pick(r, deck).element, id: -2, shape: 0 }
    r.tray[0] = { ...piece, spin: 0 }
  }
  if (r.festival) {
    const dice = { rng: hash([r.festival.id, r.seed, r.round, r.deal?.draw ?? r.turn].join('/')) }
    r.tray.forEach((tile, i) => {
      const marked = random(dice) * 100 < r.festival!.chance
      if (tile && tile !== held[i] && marked) tile.marked = true
    })
  }
  if (r.mutation === 'garden' && r.tray[0] && !r.tray[0].enchant) r.tray[0].enchant = 'seed'
}
export function startRound(r: Run) {
  if (r.deal) {
    r.deal.draw = 0
    r.deal.scores[r.round] = 0
    seedStage(r, 'board')
  }
  delete r.clearPending
  r.phase = 'intro'
  const kind = r.endless ? undefined : nodeKind(r)
  r.boss =
    r.round % 3 === 2 || (r.heat >= 4 && (kind ? kind === 'large' : r.round % 3 === 1))
      ? r.order[Math.floor(r.round / 3) % 8]
      : null
  r.picky = pick(r, elements)
  r.board = Array(64).fill(null)
  r.score = 0
  r.lastElement = -1
  r.turn = 0
  r.combo = 0
  r.misses = 0
  r.golden = 0
  r.last = null
  r.shop = []
  r.rerolls = 0
  for (let i = r.relics.length - 1; i >= 0; i--) if (r.relics[i].temporary) removeRelic(r, i)
  r.relics.forEach((it) => (it.charge = 0))
  if (r.hero === 'scholar' && r.relics.length < slots(r)) {
    const virtualSlots = r.relics.length + r.relics.filter(it => materials(it.id)).length
    const id = pick(
      virtualSlots < slots(r) ? r : { rng: r.rng },
      r.pool.filter((i) => !reserved(r, i)),
    )
    equipRelic(r, { ...grant(id), temporary: true })
    if (!r.owned.includes(id)) r.owned.push(id)
  }
  const baseRound = r.round - (r.round % 3)
  const difficulty =
    kind === 'small' ? baseRound : kind === 'large' || kind === 'elite' ? baseRound + 1 : r.round
  r.target =
    r.endless && r.endlessBase
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(r.endlessBase * 1.5 ** (r.round - 23)))
      : Math.round(targetFor(difficulty, r.heat, r.hero) * (kind === 'elite' ? 1.4 : 1))
  r.steps =
    20 +
    (r.hero === 'minimalist' ? 5 : 0) -
    (r.heat >= 2 ? 1 : 0) -
    (r.heat >= 10 ? 1 : 0) +
    (r.rule === 0 ? 1 : 0) +
    (r.mutation === 'frost' ? 1 : 0) +
    r.nextSteps -
    (r.hero === 'engraver' ? 3 : 0) -
    (r.hero === 'gardener' ? 2 : 0) -
    (r.boss === 'toll' || r.boss === 'leviathan' ? 3 : 0)
  r.steps = Math.max(1, r.steps)
  r.nextSteps = 0
  stageEffects(r, 'onRoundStart')
  stones(
    r,
    (r.boss === 'stone' || r.boss === 'eclipse' ? 6 : 0) + (r.heat >= 6 ? 2 : 0) + (r.rule === 2 ? 2 : 0) + (r.mutation === 'frost' ? 2 : 0),
  )
  draw(r)
  normalizeMist(r)
}
export function chooseNode(r: Run, col: number) {
  if (r.phase !== 'route' || !accessible(r.route, col)) return false
  const depth = r.route.path.length
  r.round = Math.floor(r.round / 3) * 3 + depth
  if (r.deal && r.round === 0) r.deal.opening = col
  seedStage(r, 'node', col)
  r.route.path.push(col)
  const kind = nodeKind(r)
  delete r.route.finds
  delete r.route.accepted
  delete r.route.outcome
  r.route.gifts = []
  r.shop = []
  r.reward = 0
  r.boss = null
  if (kind === 'chest') {
    r.route.gifts = giftOptions(r, 0)
    r.phase = 'reward'
  } else if (kind === 'event') {
    r.route.event = Math.floor(random(r) * events.length)
    r.phase = 'event'
  } else if (kind === 'camp') {
    r.route.enchant = campEnchant(r)
    r.phase = 'camp'
  } else if (kind === 'shop') {
    r.phase = 'shop'
    r.rerolls = 0
    rollShop(r, true)
  } else startRound(r)
  return true
}
export function advance(r: Run) {
  if (r.phase === 'event' && r.route.outcome !== undefined) {
    r.phase = 'route'
    return true
  }
  if (r.phase === 'won') {
    r.endless = true
    r.endlessEntry = r.total
    r.endlessBase = r.target
  } else if (r.phase !== 'shop') return false
  delete r.clearPending
  if (r.endless) {
    r.round++
    startRound(r)
  } else {
    if (r.round % 3 === 2) {
      r.round++
      r.route = chart(r.seed, level(r))
    }
    r.phase = 'route'
  }
  return true
}
export function legal(r: Run, t: Tile, x: number, y: number) {
  const width = boardWidth(r)
  const s = form(t, r.boss === 'mirror'),
    edge = r.boss === 'narrow' ? 1 : 0
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < edge ||
    y < edge ||
    x + s.w > width - edge ||
    y + s.h > width - edge
  )
    return false
  return s.cells.every(([cx, cy]) => {
    const i = (y + cy) * width + x + cx
    return !r.board[i] && (!r.sockets || r.sockets[i] === '+')
  })
}
function fitsSomewhere(r: Run, t: Tile) {
  const width = boardWidth(r)
  return r.board.some((_, i) => legal(r, t, i % width, Math.floor(i / width)))
}
export function nearestPlacement(r: Run, tile: Tile, x: number, y: number) {
  const shape = form(tile, r.boss === 'mirror')
  const width = boardWidth(r)
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= width) return null
  const distance = (cx: number, cy: number) => (2 * cx - shape.w + 1) ** 2 + (2 * cy - shape.h + 1) ** 2
  const [anchorX, anchorY] = [...shape.cells].sort(([ax, ay], [bx, by]) =>
    distance(ax, ay) - distance(bx, by) || ay - by || ax - bx,
  )[0]
  let nearest: { x: number; y: number } | null = null
  let best = Infinity
  // Each filled cell offers one alignment that covers the tap. Choose the smallest
  // shift from the center anchor, with top-left breaking ties on both axes.
  for (const [cx, cy] of shape.cells) {
    const left = x - cx, top = y - cy
    const shift = Math.abs(cx - anchorX) + Math.abs(cy - anchorY)
    if (!legal(r, tile, left, top)) continue
    if (shift < best || (shift === best && nearest &&
        (top < nearest.y || (top === nearest.y && left < nearest.x)))) {
      best = shift
      nearest = { x: left, y: top }
    }
  }
  return nearest
}
export function anyMove(r: Run) {
  return r.tray.some((t) => t && fitsSomewhere(r, t))
}
export function visible(r: Run, index: number) {
  return r.boss !== 'mist' || index === r.tray.findIndex(Boolean)
}
export function canTurn(r: Run, t: Tile) {
  return has(r, 68) || r.hero === 'witch' || t.enchant === 'mirror'
}
export function rotate(r: Run, index: number) {
  const t = r.tray[index]
  if (r.phase !== 'play' || !t || !visible(r, index) || !canTurn(r, t)) return false
  t.spin = (t.spin + 1) % 4
  return true
}
export function comboLimit(r: Run) {
  return has(r, 68) ? 5 : r.boss === 'winter' || r.heat >= 7 || r.mutation === 'cinder' ? 2 : 3
}
export function movesUntilBreak(r: Run) {
  return Math.max(1, comboLimit(r) - r.misses, has(r, 78) ? 6 - r.turn : has(r, 12) ? 4 - r.turn : 0)
}
function pureElement(gems: Gem[], twoColors: boolean): number {
  if (twoColors) {
    const counts = new Map<number, number>()
    for (const g of gems) {
      if (g.element === 4) return -1
      if (g.enchant !== 'rainbow') counts.set(g.element, (counts.get(g.element) ?? 0) + 1)
    }
    return counts.size > 2 ? -1 : ([...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0)
  }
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
export function calculate(r: Run, t: Tile, drop: number[], lines: number[][], commit = false, blast?: number): Result {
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
    fireMajority = scored.length && has(r, 72),
    stonePurity = scored.length && has(r, 81),
    pure = scored.map(l => {
      const line = l.map(gemAt)
      if (!stonePurity && !fireMajority) return pureElement(line, has(r, 69))
      const gems = stonePurity ? line.filter(g => g.element !== 4) : line
      if (!gems.length) return -1
      if (fireMajority && gems.filter(g => g.element === 0).length * 2 > gems.length) return 0
      return pureElement(gems, has(r, 69))
    }).filter(e => e >= 0)
  const removed = new Set(lines.flat())
  const blastCells: number[] = []
  const width = boardWidth(r)
  if (blast !== undefined) {
    const bx = blast % width, by = Math.floor(blast / width)
    for (let y = Math.max(0, by - 1); y <= Math.min(width - 1, by + 1); y++)
      for (let x = Math.max(0, bx - 1); x <= Math.min(width - 1, bx + 1); x++) {
        const i = y * width + x
        if (!r.board[i] && !drop.includes(i)) continue
        if (!removed.has(i)) blastCells.push(i)
        removed.add(i)
      }
  }
  const cleared = lines.length > 0 || blast !== undefined
  const flowers = r.hero === 'gardener' ? cells.filter(g => growthAt(g, r.turn) === 3).length : 0
  indices.push(...blastCells)
  cells.push(...blastCells.map(gemAt))
  if (cleared && has(r, 71))
    r.board.forEach((g, i) => {
      if (g?.element === 4) removed.add(i)
    })
  for (const i of removed) {
    if (gemAt(i).enchant !== 'blast') continue
    for (let y = Math.max(0, Math.floor(i / width) - 1); y <= Math.min(width - 1, Math.floor(i / width) + 1); y++)
      for (let x = Math.max(0, (i % width) - 1); x <= Math.min(width - 1, (i % width) + 1); x++) {
        const j = y * width + x
        if (r.board[j] || drop.includes(j)) removed.add(j)
      }
  }
  const combo = cleared
    ? r.combo + 1
    : r.misses + 1 >= comboLimit(r) && !(r.turn < 3 && has(r, 12)) && !(r.turn < 5 && has(r, 78))
      ? 0
      : r.combo
  const c: ScoreContext = {
    r,
    tile: t,
    cells,
    indices,
    lines: blast === undefined ? scored : [...scored, blastCells],
    scored,
    cleared,
    pure,
    empty: cleared
      ? activeSize(r) ** 2 - r.board.reduce((n, g) => n + Number(!!g), 0) - drop.length + removed.size
      : 0,
    placed: drop.length,
    combo,
    chips:
      drop.length +
      (r.mutation === 'cinder' ? 2 * drop.length : 0) +
      (r.mutation === 'spire' ? 12 * scored.filter((l) => l[1] !== l[0] + 1).length : 0) +
      (t.enchant === 'ember' ? 12 : 0) +
      (t.enchant === 'ingot' && r.gold > 0 ? 25 : 0) +
      cells.reduce((n, g) => n + cellValue(g, r.turn) + r.cellBonus, 0),
    mult:
      scored.length +
      Number(blast !== undefined) +
      flowers +
      (r.mutation === 'aurora' && t.element === r.turn % 4 ? 2 : 0) +
      (r.mutation === 'tide' && r.turn % 4 === 3 ? 2 : 0) +
      combo +
      (r.boss === 'drought' || r.boss === 'eclipse' ? 0 : pure.length * 2) +
      (r.rule === 1 && t.element === 1 ? 1 : 0) +
      (r.hero === 'weaver' && r.lastElement >= 0 && r.lastElement !== t.element ? 3 : 0),
    scale: r.mutation === 'comet' && r.steps <= 4 ? 1.4 : 1,
    coins:
      (t.enchant === 'dew' && (scored.length || blast !== undefined) ? 2 : 0) -
      Number(t.enchant === 'ingot' && r.gold > 0) +
      [...removed].filter((i) => gemAt(i).enchant === 'foil').length,
    goldBonus: 0,
    commit,
  }
  // A complete elemental set resonates when its element is placed.
  if (r.relics.length >= 3 && r.relics.filter((it) => themesByElement[t.element].includes(it.id)).length >= 3)
    c.mult += 4
  const effective = () => shownMult((cleared ? c.mult : Math.max(1, c.mult)) * c.scale)
  const triggers: number[] = []
  const trace: ScoreStep[] | undefined = commit
    ? [{ id: -1, chips: c.chips, mult: effective(), coins: c.coins, charged: 0, addMult: 0, factor: 1 }]
    : undefined
  for (const item of r.relics) {
    const def = relics[item.id]
    if (!def.effect || (def.hook !== 'onPlace' && !c.lines.length)) continue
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
        mult: effective(),
        addMult: c.mult - base,
        factor: shownMult(c.scale / scale),
        coins: c.coins,
        charged: item.charge - charge,
      })
    }
  }
  const suppressed = lines.length > 0 && c.lines.length === 0
  const mult = suppressed ? 0 : effective()
  if (suppressed)
    trace?.forEach((step) => {
      step.mult = 0
    })
  const score = handScore(c.chips, mult)
  if (commit) {
    r.combo = combo
    r.misses = cleared ? 0 : Math.min(comboLimit(r), r.misses + 1)
    r.golden += c.goldBonus
  }
  return {
    ...(flowers ? { flowers } : {}),
    ...(blast === undefined ? {} : { blast, blastGems: blastCells.length }),
    chips: c.chips,
    mult,
    score,
    lines,
    removed: [...removed],
    pure: pure.length,
    perfect: cleared && c.empty === activeSize(r) ** 2,
    triggers,
    coins: c.coins,
    drop,
    trace,
  }
}
export const isClear = (result: Result) => result.lines.length > 0 || result.blast !== undefined
export function blastCenter(r: Run, t: Tile, x: number, y: number) {
  if (r.hero !== 'sapper' || r.fuse !== fuseLength) return undefined
  const { w, h } = form(t, r.boss === 'mirror')
  return (y + Math.floor((h - 1) / 2)) * boardWidth(r) + x + Math.floor((w - 1) / 2)
}
export function evaluate(r: Run, t: Tile, x: number, y: number, commit = false) {
  const width = boardWidth(r)
  const drop = form(t, r.boss === 'mirror').cells.map(([dx, dy]) => (y + dy) * width + x + dx)
  const lines = roundLines(r).filter((l) => l.every((i) => r.board[i] || drop.includes(i)))
  return calculate(r, t, drop, lines, commit, blastCenter(r, t, x, y))
}
export function checkSpace(r: Run, mayUndo = true, checkpoint?: () => void) {
  if (anyMove(r) || canRecoverByTurning(r)) return
  if (r.items.includes('phoenix') && !r.phoenix) {
    r.items.splice(r.items.indexOf('phoenix'), 1)
    r.phoenix = true
    r.bottles++
    for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) r.board[y * 8 + x] = null
    normalizeMist(r)
    if (anyMove(r)) return
  }
  if (!hasRescue(r, mayUndo, checkpoint)) {
    r.phase = 'lost'
    r.endReason = 'full'
  }
}
function fitsAfterTurn(r: Run, t: Tile) {
  return canTurn(r, t) && [1, 2, 3].some(turn => fitsSomewhere(r, { ...t, spin: (t.spin + turn) % 4 }))
}
function canRecoverByTurning(r: Run) {
  return r.tray.some((t, index) => t && visible(r, index) && fitsAfterTurn(r, t))
}
// At most two bottles. Try board-changing effects on copies, including a two-bottle rescue.
function hasRescue(r: Run, mayUndo: boolean, checkpoint?: () => void): boolean {
  if (canRecoverByTurning(r) || (mayUndo && r.items.includes('sand'))) return true
  for (const [index, item] of r.items.entries()) {
    if (!['redraw', 'pebble', 'hammer', 'bomb', 'chisel', 'turn'].includes(item)) continue
    const targets = item === 'redraw' ? 1 : item === 'pebble' || item === 'turn' ? r.tray.length : 64
    for (let target = 0; target < targets; target++) {
      checkpoint?.()
      const copy = {
        ...r,
        ...(r.deal ? { deal: { ...r.deal } } : {}),
        board: r.board.slice(),
        items: [...r.items],
        tray: r.tray.map((t) => t && { ...t }),
      }
      if (applyItem(copy, index, target) && (anyMove(copy) || hasRescue(copy, false, checkpoint))) return true
    }
  }
  return false
}
export function clearStars(score: number, target: number) {
  if (score >= target * 1.5) return 3
  return score >= target * 1.25 ? 2 : 1
}
export function resolveRound(r: Run, checkpoint?: () => void) {
  if (r.phase !== 'play' && r.phase !== 'intro') return
  if (r.score >= r.target) {
    r.clears++
    brew(r)
    r.clearPending = true
    const interest = Math.min(
      (r.hero === 'merchant' ? 10 : 5) - (r.heat >= 5 ? 2 : 0),
      Math.floor(r.gold / 5),
    )
    const kind = !r.endless && nodeKind(r)
    const bounty = kind === 'large' || kind === 'elite' ? 4 : kind === 'small' ? 3 : 3 + (r.round % 3)
    r.reward = bounty * (r.mutation === 'mint' ? 2 : 1) + Math.min(5, r.steps) + interest
    stageEffects(r, 'onRoundEnd')
    r.gold += r.reward
    r.peakGold = Math.max(r.gold, r.peakGold)
    r.phase = r.round === 23 ? 'won' : kind === 'elite' ? 'reward' : 'shop'
    if (r.phase === 'reward') {
      r.eliteWins++
      r.route.gifts = giftOptions(r, 1)
    }
    r.board = Array(64).fill(null)
    if (r.phase === 'shop') rollShop(r, true)
  } else if (r.steps <= 0) {
    r.phase = 'lost'
    r.endReason = 'steps'
  } else checkSpace(r, true, checkpoint)
}
/** Commit the shared board, scoring and enchantment rules before the mode deals its next piece. */
export function layPiece(r: Run, index: number, x: number, y: number) {
  const t = r.tray[index]
  if (r.phase !== 'play' || !t || !visible(r, index) || !legal(r, t, x, y)) return null
  const result = evaluate(r, t, x, y, true)
  for (const i of result.drop)
    r.board[i] = {
      element: t.element,
      piece: t.id,
      ...(t.enchant ? { enchant: t.enchant } : {}),
      ...(t.marked ? { marked: true as const } : {}),
      born: r.turn,
      bar: shapes[t.shape][0].bar,
    }
  if (result.score > r.best || (!r.bestHand && result.score === r.best)) {
    r.bestHand = {
      board: r.board.map((g) => g?.element ?? -1),
      drop: result.drop,
      lines: result.lines,
      ...(r.hero === 'gardener' ? { growth: r.board.map(g => growthAt(g, r.turn)) } : {}),
      ...(result.blast === undefined ? {} : { blast: result.blast, removed: result.removed }),
      chips: result.chips,
      mult: result.mult,
      score: result.score,
    }
  }
  if (r.festival) {
    result.drops = result.removed.filter(i => r.board[i]?.marked).length
    result.dropChain = result.drops ? (r.last?.dropChain ?? 0) + 1 : 0
  }
  const shattered = new Set<number>()
  for (const i of result.removed) {
    const g = r.board[i]
    if (g?.enchant === 'glass') shattered.add(g.piece)
    r.board[i] = null
  }
  if (r.hero === 'gardener') {
    const blooms = r.board.flatMap((g, i) => growthAt(g, r.turn) === 2 ? [i] : [])
    if (blooms.length) {
      result.blooms = blooms
      r.blooms = (r.blooms ?? 0) + blooms.length
    }
    if ((result.flowers ?? 0) >= 3) r.flowerHands = (r.flowerHands ?? 0) + 1
  }
  if (r.hero === 'sapper') {
    r.fuse = Math.min(fuseLength, (result.blast === undefined ? r.fuse ?? 0 : 0) + result.lines.length)
    if (result.blast !== undefined) {
      r.blasts = (r.blasts ?? 0) + 1
      if ((result.blastGems ?? 0) >= 8) r.blastHands = (r.blastHands ?? 0) + 1
    }
  }
  for (const id of shattered) {
    if (random(r) < 0.25) {
      r.deck = r.deck.filter((p) => p.id !== id)
      if (!r.deck.length) r.deck.push({ id: r.nextId++, element: pick(r, elements), shape: 0 })
    }
  }
  if (t.enchant === 'lead') stones(r, 1)
  const lastPiece = r.tray.filter(Boolean).length === 1
  const free = t.enchant === 'feather' || (has(r, 70) && lastPiece && (isClear(result) || r.steps <= 3))
  r.tray[index] = null
  r.turn++
  r.placements++
  r.steps = Math.max(0, r.steps - (free ? 0 : r.hero === 'weaver' && r.lastElement === t.element ? 2 : 1))
  r.lastElement = t.element
  if ((r.boss === 'ash' || r.boss === 'eclipse') && r.turn % 5 === 0) stones(r, 1)
  if (r.boss === 'fossil' && r.turn % 4 === 0 && !isClear(result)) stones(r, 2)
  r.gold += result.coins
  if ((r.boss === 'greedy' || r.boss === 'leviathan') && r.turn % 4 === 0) r.gold = Math.max(0, r.gold - 1)
  r.peakGold = Math.max(r.gold, r.peakGold)
  r.score += result.score
  r.total += result.score
  r.best = Math.max(r.best, result.score)
  r.maxCombo = Math.max(r.maxCombo, r.combo)
  r.lines += result.lines.length
  r.pure += result.pure
  r.maxLines = Math.max(r.maxLines, result.lines.length)
  r.last = result
  return result
}
export function place(r: Run, index: number, x: number, y: number, at?: number, checkpoint?: () => void) {
  const before = at === undefined ? '' : packBoard(r.board, r.hero === 'gardener' ? r.turn : undefined)
  const tile = r.tray[index]
  const result = layPiece(r, index, x, y)
  if (!result) return null
  if (r.deal) r.deal.scores[r.round] = r.score
  if (isClear(result) && has(r, 67)) draw(r, true)
  else if (!r.tray.some(Boolean)) draw(r)
  normalizeMist(r)
  // A completed stage empties the board for the shop. Keep the actual settled gems in the clip.
  const growthTurn = r.hero === 'gardener' ? r.turn : undefined
  const settled = before && r.score >= r.target ? packBoard(r.board, growthTurn) : ''
  resolveRound(r, checkpoint)
  if (at !== undefined && tile) remember(r, {
    at, before, after: settled || packBoard(r.board, growthTurn), tile: gemCode(tile.element, tile.enchant),
    ...(result.blast === undefined ? {} : { blast: result.blast }),
    drop: result.drop, removed: result.removed, score: result.score,
  }, result)
  return result
}
export function normalizeMist(r: Run) {
  if (r.boss !== 'mist') return
  let movable = r.tray.findIndex((t) => t && fitsSomewhere(r, t))
  if (movable < 0) movable = r.tray.findIndex(t => t && fitsAfterTurn(r, t))
  const first = r.tray.findIndex(Boolean)
  if (movable > first && first >= 0) [r.tray[first], r.tray[movable]] = [r.tray[movable], r.tray[first]]
}
function applyItem(r: Run, index: number, target: number) {
  if (r.phase !== 'play') return false
  const item = r.items[index]
  if (item === 'hour') r.steps += 3
  else if (item === 'prism')
    r.tray.forEach((t) => {
      if (t) t.enchant = 'rainbow'
    })
  else if (item === 'turn' || item === 'pebble') {
    const t = r.tray[target]
    if (!t || !visible(r, target)) return false
    if (item === 'pebble') t.shape = 0
    else t.spin = (t.spin + 1) % 4
  } else if (item === 'hammer' || item === 'bomb' || item === 'chisel') {
    if (!Number.isInteger(target) || target < 0 || target >= 64 || !active(r, target)) return false
    const range = item === 'bomb' ? 1 : 0
    const hit = r.board.flatMap((g, i) =>
      g &&
      (item === 'chisel' || Math.abs((i % 8) - (target % 8)) <= range) &&
      Math.abs((i >> 3) - (target >> 3)) <= range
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
  return true
}
export function useItem(r: Run, index: number, target = 0, at?: number, checkpoint?: () => void) {
  const growthTurn = r.hero === 'gardener' ? r.turn : undefined
  const before = at === undefined ? '' : packBoard(r.board, growthTurn)
  if (!applyItem(r, index, target)) return false
  checkSpace(r, false, checkpoint)
  if (at !== undefined) {
    const after = packBoard(r.board, growthTurn)
    if (before !== after) remember(r, { at, before, after, tile: 0, drop: [], removed: [], score: 0 })
  }
  return true
}
export function restoreSand(current: Run, previous: Run | null) {
  if (
    !previous ||
    current.phase === 'won' ||
    (current.phase === 'lost' && current.boss) ||
    (current.phase !== 'play' && current.boss) ||
    current.round !== previous.round ||
    !current.items.includes('sand')
  )
    return null
  const r = structuredClone(previous)
  if (current.replay?.shownRound === r.round) {
    r.replay ??= { round: r.round, recent: [] }
    r.replay.shownRound = r.round
  }
  const i = r.items.indexOf('sand')
  if (i < 0) return null
  r.items.splice(i, 1)
  r.bottles++
  return r
}
