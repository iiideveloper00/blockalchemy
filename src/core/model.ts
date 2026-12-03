export type Element = 0 | 1 | 2 | 3
export type Enchant =
  | 'foil'
  | 'glass'
  | 'blast'
  | 'rainbow'
  | 'feather'
  | 'mirror'
  | 'lead'
  | 'seed'
  | 'ember'
  | 'dew'
  | 'moss'
  | 'ingot'
export const enchants: Enchant[] = [
  'foil',
  'glass',
  'blast',
  'rainbow',
  'feather',
  'mirror',
  'lead',
  'seed',
  'ember',
  'dew',
  'moss',
  'ingot',
]
export const potions = [
  'turn',
  'hammer',
  'redraw',
  'bomb',
  'sand',
  'phoenix',
  'hour',
  'prism',
  'chisel',
  'pebble',
] as const
export type Potion = (typeof potions)[number]
export const dailyHeroes = Object.freeze([
  'apprentice',
  'smith',
  'merchant',
  'witch',
  'scholar',
  'minimalist',
  'engraver',
  'weaver',
] as const)
export const alchemists = [...dailyHeroes, 'gardener', 'sapper'] as const
export type Alchemist = (typeof alchemists)[number]
export const bosses = [
  'stone',
  'mist',
  'mirror',
  'picky',
  'heavy',
  'drought',
  'narrow',
  'greedy',
  'ash',
  'winter',
  'toll',
  'fossil',
  'eclipse',
  'leviathan',
] as const
export type Boss = (typeof bosses)[number]
export type Gem = { element: Element | 4; piece: number; enchant?: Enchant; born: number; marked?: true; bar?: boolean }
export type Piece = { id: number; shape: number; element: Element; enchant?: Enchant }
export type Tile = Piece & { spin: number; marked?: true }
export type Point = readonly [number, number]
export type Relic = { id: number; charge: number; paid: number; temporary?: boolean }
export type Offer = {
  kind: 'relic' | 'add' | 'enchant' | 'remove' | 'potion'
  id: number
  cost: number
  sold?: boolean
  piece?: Piece
}
export type ScoreStep = {
  id: number
  chips: number
  mult: number
  coins: number
  charged: number
  addMult: number
  factor: number
}
export type BestHand = {
  growth?: number[]
  blast?: number
  removed?: number[]
  board: number[]
  drop: number[]
  lines: number[][]
  chips: number
  mult: number
  score: number
}
export type Result = {
  blastGems?: number
  blooms?: number[]
  flowers?: number
  blast?: number
  drops?: number
  dropChain?: number
  chips: number
  mult: number
  score: number
  lines: number[][]
  falls?: [number, number][]
  removed: number[]
  pure: number
  perfect: boolean
  triggers: number[]
  coins: number
  drop: number[]
  trace?: ScoreStep[]
}
export type NodeKind = 'small' | 'large' | 'elite' | 'chest' | 'shop' | 'event' | 'camp' | 'boss'
export type Route = {
  rows: NodeKind[][]
  path: number[]
  outcome?: number
  finds?: { relics: number[]; pieces: number[]; potion?: Potion }
  accepted?: boolean
  event: number
  gifts: number[]
  enchant: Enchant
}
export type Run = {
  brewed?: number
  fusions?: number[]
  relicSeats?: number[]
  fuse?: number
  blooms?: number
  blasts?: number
  flowerHands?: number
  blastHands?: number
  festival?: import('./events/festival').EventRule
  deal?: { version: number; draw: number; scores: Record<number, number>; opening?: number }
  ranking?: { board: 'daily' | 'weekly'; key: string; actions: number[]; version?: number; gaps?: number[] }
  opponent?: string
  ending?: 'first' | 'short'
  replay?: import('./replay').ReplayLog
  /** In a trial only the engraved sockets accept new pieces. */
  sockets?: string
  mutation?: import('./calendar').Mutation
  route: Route
  cellBonus: number
  nextSteps: number
  lastElement: number
  eliteWins: number
  eventsDone: number
  xpAwarded: number
  endlessEntry: number
  previousEndless: { floor: number; score: number }
  endlessBase: number
  seed: number
  rng: number
  hero: Alchemist
  heat: number
  daily: string
  rule: number
  round: number
  phase: 'intro' | 'play' | 'shop' | 'lost' | 'won' | 'route' | 'reward' | 'event' | 'camp'
  endReason: 'steps' | 'full' | ''
  endless: boolean
  deck: Piece[]
  nextId: number
  tray: (Tile | null)[]
  board: (Gem | null)[]
  relics: Relic[]
  items: Potion[]
  order: Boss[]
  boss: Boss | null
  picky: Element
  gold: number
  target: number
  score: number
  steps: number
  turn: number
  combo: number
  misses: number
  best: number
  bestHand: BestHand | null
  firstRun: boolean
  maxCombo: number
  lines: number
  pure: number
  placements: number
  total: number
  peakGold: number
  clears: number
  spent: number
  maxLines: number
  bottles: number
  owned: number[]
  phoenix: boolean
  shop: Offer[]
  rerolls: number
  clearPending?: boolean
  paidStageDust?: number
  reward: number
  golden: number
  pool: number[]
  last: Result | null
}
/** Bump when an existing seeded recipe or its score can change. */
export const RULES_VERSION = 3
export const potionSlots = (r: Pick<Run, 'hero'>) => r.hero === 'sapper' ? 1 : 2
export const fuseLength = 4
export const growthAt = (g: Gem | null, turn: number) =>
  g && g.element !== 4 ? Math.min(3, Math.max(0, turn - g.born - 1)) : 0
export function seedStage(r: Run, event: string, index = 0) {
  if (r.deal && r.deal.version > 0) r.rng = hash(r.seed + '/' + r.round + '/' + event + '/' + index)
}
export const boardWidth = (r: Run) => r.board.length === 81 ? 9 : 8
export function hash(s: string) {
  let n = 2166136261
  for (const c of s) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return n >>> 0
}
export function random(s: { rng: number }) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0
  let x = s.rng
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
export function pick<T>(s: { rng: number }, items: readonly T[]): T {
  return items[Math.floor(random(s) * items.length)]
}
export function shuffle<T>(s: { rng: number }, src: readonly T[]) {
  const arr = [...src]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
export function dayKey(time = Date.now()) {
  return new Date(time + 28800000).toISOString().slice(0, 10)
}
