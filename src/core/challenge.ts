import { mutations, type Mutation } from './calendar'
import { basePool, chooseNode, handScore, newRun } from './game'
import type { Highlight } from './replay'
import { alchemists, dailyHeroes, hash, RULES_VERSION, type Run } from './model'
import { replayTrial, type Attempt, type Trial } from './modes'
import { randomRelics } from './relics'
import { firstSage } from './fusion'
import { RankOp, maxRankActions } from './ranking'
export { maxRankActions } from './ranking'
import { gameUrl } from './links'

export type Challenge = {
  fusion?: boolean
  festival?: Run['festival']
  version: number
  seed: number
  hero: number
  heat: number
  daily: string
  mutation?: Mutation
  trial?: number
  firstRun: boolean
  opening?: number
  pool: number[]
  frame: number
  name: string
  total: number
  scores: Record<number, number>
  moves?: number[]
  actions?: number[]
  reply?: number
  exhibition?: boolean
}
export type ChallengeEntry = {
  token: string
  sent: boolean
  unread: boolean
  rival?: string
  mine?: number
}
export type ChallengeBook = { name?: string; entries: ChallengeEntry[] }
export const challengeUrl = (token: string) => gameUrl + '/#c=' + token
export const cleanName = (s: string) => [...s.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, 16).join('')
export function fromResult(r: Run, name: string, frame: number, attempt?: Attempt): Challenge {
  const scores = attempt ? { 0: r.total } : r.deal?.scores ?? { [r.round]: r.score }
  const opponent = attempt ? attempt.opponent : r.opponent
  const original = opponent ? decodeChallenge(opponent) : undefined
  return {
    // R21 test saves used 4 with the same deterministic stream and scoring as 3.
    version: original?.version ?? (attempt || r.deal?.version === 4 ? RULES_VERSION : r.deal?.version ?? 0),
    ...(opponent && original ? { reply: hash(opponent), exhibition: isExhibition(original) } : {}),
    ...(r.fusions?.length ? { fusion: true } : {}),
    seed: r.seed, hero: alchemists.indexOf(r.hero), heat: r.heat, daily: r.daily,
    ...(r.festival ? { festival: r.festival } : {}),
    mutation: r.mutation, firstRun: r.firstRun, opening: r.deal?.opening, pool: r.pool,
    trial: attempt?.id, moves: attempt?.moves, frame, name: cleanName(name), total: r.total, scores,
  }
}
export function acceptRun(c: Challenge) {
  const r = newRun(c.seed, alchemists[c.hero], c.heat, c.daily, c.pool, c.firstRun, c.mutation, c.festival)
  r.deal!.version = c.version
  if (c.opening !== undefined) chooseNode(r, c.opening)
  return r
}
export function verifyTrial(c: Challenge, trial: Trial) {
  if (isExhibition(c) || !c.moves) return true
  try {
    const r = replayTrial(trial, c.moves)
    return trial.id === c.trial && r.phase !== 'play' && r.total === c.total
  } catch { return false }
}
export function verifyHighlight(c: Challenge, clip: Highlight) {
  const focus = clip.events[clip.focus]
  const stage = c.scores[clip.round]
  return !!focus && focus.score === handScore(clip.chips, clip.mult) &&
    clip.events.every(e => Number.isSafeInteger(e.score) && e.score >= 0) &&
    clip.events.reduce((sum, e) => sum + e.score, 0) <= (stage ?? (c.version === 0 ? c.total : -1))
}

type Problem = 'brokenLink' | 'shortLink' | 'badSeal'
export class LinkError extends Error {
  constructor(readonly reason: Problem) { super(reason) }
}
const invalid = (): never => { throw new LinkError('brokenLink') }
function put(bytes: number[], n: number) {
  if (!Number.isSafeInteger(n) || n < 0) invalid()
  while (n >= 128) {
    bytes.push(n % 128 + 128)
    n = Math.floor(n / 128)
  }
  bytes.push(n)
}
const binary = (bytes: number[] | Uint8Array) => String.fromCharCode(...bytes)
function base64(bytes: number[] | Uint8Array) {
  return btoa(binary(bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
const fullPool = randomRelics
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])
const maxBytes = 1600 // Also fits a single medium-correction QR, including its URL and quiet zone.
const maxRankBytes = 5500
// Tag the rules number on exhibition replies. Older readers accept the packet and see foreign rules.
const exhibitionTag = 0x100000000
// Wire format 1: uint16LE length, format, rules, flags, seed, packed recipe, UTF-8 name,
// total, delta-coded stage numbers and scores, optional trial moves/parent, uint32LE FNV-1a.
// Lengths and scores use unsigned base-128 integers. Game rules and wire format evolve separately.
// Format 4 carries legacy ranked actions. Format 5 flags fused results and optionally ranks them.
export function encodeChallenge(c: Challenge) {
  const wideHero = c.hero >= dailyHeroes.length
  const ranked = c.actions !== undefined
  const fusion = c.fusion || c.actions?.some(action => action % 16 === RankOp.Fuse)
  const extended = fusion || ranked || wideHero || !!c.festival || c.frame >= 8 || (c.trial ?? 0) >= 90
  const bytes = [0, 0, fusion ? 5 : ranked ? 4 : wideHero ? 3 : extended ? 2 : 1]
  put(bytes, c.exhibition && c.reply !== undefined ? exhibitionTag + c.version : c.version)
  const mode = c.trial !== undefined ? 2 : c.daily ? 1 : c.mutation ? 3 : 0
  bytes.push(mode | (+c.firstRun << 2) | (c.moves ? 8 : 0) | (c.reply !== undefined ? 16 : 0) | (fusion && ranked ? 32 : 0))
  put(bytes, c.seed)
  bytes.push(c.hero | (c.heat << (wideHero || ranked || fusion ? 4 : 3)), (c.frame & 7) | ((c.opening === undefined ? 3 : c.opening) << 3),
    c.mutation ? mutations.indexOf(c.mutation) + 1 : 0)
  if (extended) {
    put(bytes, c.frame)
    put(bytes, c.festival?.id ?? 0)
    if (c.festival) put(bytes, c.festival.chance)
  }
  if (c.daily) put(bytes, Date.parse(c.daily) / 86400000)
  if (c.trial !== undefined) put(bytes, c.trial)
  const extras = [38, 39, 40, 41].filter(id => c.pool.includes(id))
  if (same(c.pool, fullPool)) bytes.push(16)
  else if (same(c.pool, [...basePool, ...extras])) bytes.push(extras.reduce((mask, id) => mask | 1 << (id - 38), 0))
  else bytes.push(17, c.pool.length, ...c.pool)
  const name = new TextEncoder().encode(cleanName(c.name))
  bytes.push(name.length, ...name)
  put(bytes, c.total)
  const stages = Object.entries(c.scores)
  put(bytes, stages.length)
  let prev = -1
  for (const [round, score] of stages) {
    put(bytes, Number(round) - prev - 1)
    put(bytes, score)
    prev = Number(round)
  }
  if (c.moves) bytes.push(c.moves.length, ...c.moves)
  if (c.reply !== undefined) put(bytes, c.reply)
  if (c.actions) {
    if (c.actions.length > maxRankActions) invalid()
    put(bytes, c.actions.length)
    for (const op of c.actions) put(bytes, op)
  }
  const size = bytes.length + 4
  if (size > (ranked ? maxRankBytes : maxBytes)) invalid()
  bytes[0] = size & 255
  bytes[1] = size >> 8
  const seal = hash(binary(bytes))
  for (let shift = 0; shift < 32; shift += 8) bytes.push((seal >>> shift) & 255)
  return base64(bytes)
}
export function decodeChallenge(token: string): Challenge {
  if (token.length < 4) throw new LinkError('shortLink')
  if (token.length > Math.ceil(maxRankBytes * 4 / 3) || /[^A-Za-z0-9_-]/.test(token)) invalid()
  const input = token.replaceAll('-', '+').replaceAll('_', '/')
  const header = atob(input.slice(0, 4))
  const size = header.charCodeAt(0) + header.charCodeAt(1) * 256
  if (token.length < Math.ceil(size * 4 / 3)) throw new LinkError('shortLink')
  if (size < 12 || token.length !== Math.ceil(size * 4 / 3)) invalid()
  const bytes = Uint8Array.from(atob(input), ch => ch.charCodeAt(0))
  const end = size - 4
  if (base64(bytes) !== token || new DataView(bytes.buffer).getUint32(end, true) !== hash(binary(bytes.subarray(0, end)))) throw new LinkError('badSeal')
  let pos = 2
  function byte(): number { return pos < end ? bytes[pos++] : invalid() }
  function uint(max = Number.MAX_SAFE_INTEGER) {
    let value = 0
    for (let scale = 1; scale <= Number.MAX_SAFE_INTEGER; scale *= 128) {
      const b = byte()
      value += (b & 127) * scale
      if (!Number.isSafeInteger(value) || value > max) invalid()
      if (b < 128) return value
    }
    return invalid()
  }
  const format = byte()
  if (format < 1 || format > 5) invalid()
  const wireVersion = uint(), flags = byte(), mode = flags & 3, seed = uint(0xffffffff)
  const fusion = format === 5
  const ranked = format === 4 || (fusion && !!(flags & 32))
  if (size > (ranked ? maxRankBytes : maxBytes) || (fusion && mode === 2)) invalid()
  const exhibition = !!(flags & 16) && wireVersion >= exhibitionTag
  const version = exhibition ? wireVersion - exhibitionTag : wireVersion
  const heroBits = format >= 3 ? 4 : 3
  const heroHeat = byte(), hero = heroHeat & ((1 << heroBits) - 1), heat = heroHeat >> heroBits
  if (hero >= alchemists.length || (format === 3 && (hero < dailyHeroes.length || mode === 1 || mode === 2))) invalid()
  const appearance = byte(), col = appearance >> 3, sky = byte()
  const frame = format >= 2 ? uint(65535) : appearance & 7
  const eventId = format >= 2 ? uint(65535) : 0
  const festival = eventId ? { id: eventId, chance: uint(100) } : undefined
  if ((frame & 7) !== (appearance & 7) || (festival && mode === 2)) invalid()
  const mutation = mutations[sky - 1], firstRun = !!(flags & 4)
  if (flags > (fusion ? 63 : 31) || heat > 10 || col > 3 || sky > mutations.length || (mode === 3 && !sky) || (mode === 0 && sky)) invalid()
  const daily = mode === 1 ? new Date(uint(2932896) * 86400000).toISOString().slice(0, 10) : ''
  const trial = mode === 2 ? uint(format >= 2 ? 65535 : 89) : undefined
  const kind = byte()
  if (kind > 17) invalid()
  const pool = kind === 17 ? Array.from({ length: byte() }, byte) : kind === 16 ? [...fullPool] :
    [...basePool, ...[38, 39, 40, 41].filter((_, i) => kind & 1 << i)]
  if (new Set(pool).size !== pool.length || pool.length < 8 || pool.some(id => id >= firstSage)) invalid()
  const len = byte()
  if (len > 64 || pos + len > end) invalid()
  let name: string
  try { name = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(pos, pos + len)) }
  catch { return invalid() }
  if (!name || name !== cleanName(name)) invalid()
  pos += len
  const total = uint(), count = uint(end), scores: Record<number, number> = {}
  let sum = 0, round = -1
  for (let i = 0; i < count; i++) {
    round += uint() + 1
    if (!Number.isSafeInteger(round)) invalid()
    sum += scores[round] = uint()
  }
  const moves = flags & 8 ? Array.from({ length: byte() }, byte) : undefined
  const reply = flags & 16 ? uint(0xffffffff) : undefined
  const actions = ranked ? Array.from({ length: uint(maxRankActions) }, () => uint(0xfffffff)) : undefined
  if (actions && fusion !== actions.some(action => action % 16 === RankOp.Fuse)) invalid()
  if (pos !== end || !count || sum > total || (version !== 0 && sum !== total)) invalid()
  if (mode === 2 && (seed !== trial || count !== 1 || scores[0] !== total || firstRun || sky || heat || hero || col !== 3)) invalid()
  if (moves && (trial === undefined || moves.length > 80 || moves.some(n => n >= 81))) invalid()
  if (daily && !exhibition && (version === RULES_VERSION || version === 4) &&
    (seed !== hash(daily) || hero !== seed % dailyHeroes.length || heat || firstRun || kind !== 16)) invalid()
  return { ...(festival ? { festival } : {}), ...(exhibition ? { exhibition } : {}), version, seed, hero, heat, daily, mutation, trial, firstRun, opening: col === 3 ? undefined : col,
    pool, frame, name, total, scores, moves, reply, ...(actions ? { actions } : {}), ...(fusion ? { fusion } : {}) }
}

export function findEntry(book: ChallengeBook, token: string, sent: boolean) {
  return book.entries.find(e => e.token === token && e.sent === sent)
}
export function rememberChallenge(book: ChallengeBook, token: string, sent: boolean, rival?: string) {
  const c = decodeChallenge(token)
  let entry = findEntry(book, token, sent)
  if (!entry) {
    entry = { token, sent, unread: !sent }
    book.entries.unshift(entry)
    book.entries.length = Math.min(30, book.entries.length)
  }
  if (rival) entry.rival = rival
  if (!sent && c.reply !== undefined) {
    const original = book.entries.find(e => e.sent && hash(e.token) === c.reply)
    if (original) {
      const source = decodeChallenge(original.token)
      if (source.seed === c.seed && source.daily === c.daily && source.trial === c.trial && source.hero === c.hero &&
        source.version === c.version && source.festival?.id === c.festival?.id && source.festival?.chance === c.festival?.chance &&
        source.heat === c.heat && source.mutation === c.mutation && source.firstRun === c.firstRun &&
        source.opening === c.opening && same(source.pool, c.pool)) original.rival = token
    }
  }
  return entry
}
export function isExhibition(c: Challenge) {
  return c.exhibition || c.version !== RULES_VERSION
}
export function verdict(c: Challenge, mine?: number) {
  return isExhibition(c) ? 'friendly' : mine === undefined ? 'pendingDuel' :
    mine === c.total ? 'drawDuel' : mine > c.total ? 'wonDuel' : 'lostDuel'
}
