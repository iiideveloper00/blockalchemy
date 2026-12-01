import { anyMove, draw, layPiece, legal, newRun } from './game'
import { boardWidth, shuffle, type Boss, type Enchant, type Element, type Run, type Tile } from './model'
import { form } from './shapes'
import { grant } from './shop'

export type TrialGoal = 'empty' | 'burst' | 'score' | 'pure' | 'stone' | 'lines' | 'duet'
export type Trial = {
  id: number
  gravity?: boolean
  pattern: string
  pieces: { shape: number; spin: number; element: Element; enchant?: Enchant }[]
  goal: TrialGoal
  amount: number
  boss: Boss | null
  relics: number[]
  optimal: number
  solution: number[]
  thresholds: [number, number, number] // three, two, one stars
}
export type Attempt = { id: number; moves: number[]; hint?: number; opponent?: string }
export type Modes = {
  stars: number[]
  hints: { day: string; used: number }
  trial: Attempt | null
  zen: Run | null
}
export const freshModes = (): Modes => ({
  stars: Array(90).fill(0),
  hints: { day: '', used: 0 },
  trial: null,
  zen: null,
})
export function freeHints(m: Modes, day: string) {
  return day > m.hints.day ? 3 : 3 - m.hints.used
}
export function hintCost(m: Modes, day: string, tickets = 0) {
  return freeHints(m, day) + tickets === 0 ? 1 : 0
}
export function spendHint(m: Modes, wallet: { sand: number; sky?: { tickets: number } }, day: string) {
  const cost = hintCost(m, day)
  if (cost && wallet.sky?.tickets) {
    wallet.sky.tickets--
    return true
  }
  if (wallet.sand < cost) return false
  wallet.sand -= cost
  if (day > m.hints.day) m.hints = { day, used: 1 }
  else m.hints.used = Math.min(3, m.hints.used + 1)
  return true
}
const dealTrial = (t: Trial, n: number): Tile => ({ ...t.pieces[n], id: n })
export function openTrial(t: Trial) {
  const r = newRun(t.id)
  r.phase = 'play'
  r.boss = t.boss
  r.picky = t.pieces.at(0)!.element
  r.relics = t.relics.map((id) => grant(id))
  r.items = []
  r.sockets = t.pattern
  r.board = [...t.pattern].map((v) =>
    /[0-4]/.test(v) ? { element: Number(v) as Element | 4, born: 0, piece: -1 } : null,
  )
  r.steps = t.thresholds[2]
  r.tray = [dealTrial(t, 0)]
  return r
}
export function trialProgress(t: Trial, r: Run) {
  switch (t.goal) {
    case 'lines':
      return r.lines
    case 'duet':
      return Number(r.pure >= 1) + Number(!r.board.some((g) => g?.element === 4))
    case 'empty':
      return Number(!r.board.some(Boolean))
    case 'burst':
      return r.maxLines
    case 'score':
      return r.score
    case 'pure':
      return r.pure
    case 'stone':
      return [...t.pattern].filter((c) => c === '4').length - r.board.filter((g) => g?.element === 4).length
  }
}
export function trialMove(t: Trial, r: Run, anchor: number) {
  const width = boardWidth(r)
  const res = layPiece(r, 0, anchor % width, Math.floor(anchor / width))
  if (!res) return null
  if (t.gravity && res.lines.length) {
    res.falls = []
    for (let x = 0; x < width; x++) {
      let dest = width - 1
      for (let y = width - 1; y >= 0; y--) {
        const cell = y * width + x
        const gem = r.board[cell]
        if (!gem) continue
        r.board[cell] = null
        const landing = dest-- * width + x
        r.board[landing] = gem
        if (landing !== cell) res.falls.push([cell, landing])
      }
    }
  }
  if (trialProgress(t, r) >= t.amount) r.phase = 'won'
  else if (r.turn >= t.thresholds[2] || !t.pieces[r.turn]) r.phase = 'lost'
  else {
    r.tray = [dealTrial(t, r.turn)]
    if (!anyMove(r)) r.phase = 'lost'
  }
  return res
}
export function replayTrial(t: Trial, moves: number[]) {
  const r = openTrial(t)
  for (const cell of moves) if (!trialMove(t, r, cell)) throw Error('Invalid trial move')
  return r
}
export const trialStars = (t: Trial, r: Run) =>
  r.phase === 'won' ? 3 - t.thresholds.findIndex((limit) => r.turn <= limit) : 0

/** Iterative deepening exhausts every shorter legal sequence before returning a witness. */
export function solveTrial(t: Trial, initial = openTrial(t)): number[] | null {
  // Bounding-box origins need not be sockets (for example, a rotated L).
  const width = boardWidth(initial)
  const emptyField = { ...initial, board: Array(initial.board.length).fill(null) }
  const anchors = t.pieces.map((_, n) =>
    Array.from({ length: initial.board.length }, (_, i) => i).filter((i) =>
      legal(emptyField, dealTrial(t, n), i % width, Math.floor(i / width)),
    ),
  )
  function search(r: Run, left: number): number[] | null {
    if (r.phase === 'won') return []
    if (!left || r.phase !== 'play') return null
    for (const cell of anchors[r.turn]) {
      if (!legal(r, r.tray[0]!, cell % width, Math.floor(cell / width))) continue
      const next = {
        ...r,
        board: r.board.slice(),
        relics: r.relics.map((it) => ({ ...it })),
        tray: r.tray.slice(),
      }
      trialMove(t, next, cell)
      const tail = search(next, left - 1)
      if (tail) return [cell, ...tail]
    }
    return null
  }
  for (let depth = 0; depth <= t.thresholds[2] - initial.turn; depth++) {
    const path = search(initial, depth)
    if (path) return path
  }
  return null
}
export function newZen(seed: number) {
  const r = newRun(seed)
  delete r.deal
  r.phase = 'play'
  r.items = []
  draw(r)
  return r
}
/** Keep exactly half (rounded down). Reserve a footprint first so the next move is guaranteed. */
export function releaseZen(r: Run) {
  if (anyMove(r)) return []
  const tile = r.tray.find(Boolean)!
  const shape = form(tile)
  const occupied = r.board.flatMap((g, i) => (g ? [i] : []))
  let footprint: number[] | undefined
  for (let y = 0; y + shape.h <= 8; y++)
    for (let x = 0; x + shape.w <= 8; x++) {
      const cells = shape.cells.map(([dx, dy]) => 8 * (y + dy) + x + dx).filter((i) => r.board[i])
      if (!footprint || cells.length < footprint.length) footprint = cells
    }
  const cleared = new Set(footprint)
  for (const i of shuffle(r, occupied)) {
    if (cleared.size >= Math.ceil(occupied.length / 2)) break
    cleared.add(i)
  }
  for (const i of cleared) r.board[i] = null
  return [...cleared]
}
export function zenMove(r: Run, index: number, x: number, y: number) {
  const res = layPiece(r, index, x, y)
  if (!res) return null
  if (!r.tray.some(Boolean)) draw(r)
  const released = releaseZen(r)
  // Only session line and combo records are kept in this mode.
  r.score = r.total = r.best = r.maxLines = r.pure = r.steps = 0
  r.last = r.bestHand = null
  return { res, released }
}
