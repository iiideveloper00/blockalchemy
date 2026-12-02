import { describe, expect, it, vi } from 'vitest'
import * as model from '../src/core/model'
import { acceptRun, cleanName, decodeChallenge, encodeChallenge, fromResult, rememberChallenge, verdict, verifyHighlight, verifyTrial, type ChallengeBook } from '../src/core/challenge'
import { basePool, checkSpace, chooseNode, draw, newRun, place, restoreSand } from '../src/core/game'
import { encode, fresh, migrate } from '../src/core/profile'
import { replayTrial } from '../src/core/modes'
import { trialCatalog } from '../src/core/trialCatalog'
import { RULES_VERSION } from '../src/core/model'
import { hash } from '../src/core/model'
import { rollShop } from '../src/core/shop'

function run(daily = '') {
  const r = newRun(0xffffffff, 'engraver', 7, daily, [...basePool, 39, 41], true, 'frost')
  chooseNode(r, r.route.rows[0].indexOf('small'))
  return r
}
function packet() { return fromResult(run(), '月岩', 7) }
describe('好友挑戰', () => {
  it.each(['', '2026-12-01'])('recreates the sender’s entire opening across accounts and dates %s', daily => {
    const original = run(daily)
    const payload = fromResult(original, '霜星✨', 3)
    const token = encodeChallenge(payload)
    expect(token).toMatch(/^[\w-]+$/)
    const decoded = decodeChallenge(token)
    expect(encodeChallenge(decoded)).toBe(token)
    expect(acceptRun(decoded)).toStrictEqual(original)
  })
  it('preserves ordered custom pools and large scores with gaps', () => {
    const c = packet()
    c.pool.reverse()
    c.scores = { 0: 0, 2: 4_294_967_299, 25: 88 }
    c.total = 4_294_967_387
    const restored = decodeChallenge(encodeChallenge(c))
    expect(restored.pool).toEqual(c.pool)
    expect(restored.scores).toEqual(c.scores)
    expect(restored.total).toBe(c.total)
  })
  it('a redraw rescue probe leaves the live deal untouched', () => {
    const r = run()
    r.board.fill({ element: 4, piece: -1, born: 0 })
    r.items = ['redraw']
    r.phase = 'play'
    const before = structuredClone(r.deal)
    checkSpace(r)
    expect(r.deal).toEqual(before)
  })
  it('isolates the same draw and shop roll from unrelated board RNG and elapsed turns', () => {
    const a = run(), b = structuredClone(a)
    a.rng = 1337
    a.turn += 4
    draw(a); draw(b)
    expect(a.tray).toEqual(b.tray)
    draw(a)
    a.phase = b.phase = 'shop'
    rollShop(a, true); rollShop(b, true)
    expect(a.shop).toEqual(b.shop)
    rollShop(a); rollShop(b)
    expect(a.shop).toEqual(b.shop)
  })
  it('persists scores with the move and rewinds them with time sand', () => {
    const r = run()
    r.phase = 'play'
    r.board.fill(null)
    r.items = ['sand']
    const previous = structuredClone(r)
    expect(place(r, 0, 0, 0)).toBeTruthy()
    expect(r.deal!.scores[0]).toBe(r.total)
    const save = fresh()
    save.run = r
    expect(migrate(encode(save)).run!.deal).toEqual(r.deal)
    expect(restoreSand(r, previous)!.deal).toEqual(previous.deal)
  })
  it('keeps unrelated purchases from shifting the next shelf', () => {
    const a = run(), b = structuredClone(a)
    a.phase = b.phase = 'shop'
    rollShop(a, true)
    const held = b.pool.find(id => !a.shop.slice(0, 2).some(o => o.id === id))!
    b.relics.push({ id: held, paid: 4, charge: 0 })
    rollShop(b, true)
    expect(b.shop).toEqual(a.shop)
  })
  it('rejects truncated, noncanonical, damaged or contradictory packets', () => {
    const c = packet(), token = encodeChallenge(c)
    for (const n of [0, 1, 2, 3, 4, 8, token.length - 1, token.length - 2]) expect(() => decodeChallenge(token.slice(0, n))).toThrow('shortLink')
    expect(() => decodeChallenge(token.slice(0, 9) + (token[9] === 'X' ? 'Y' : 'X') + token.slice(10))).toThrow('badSeal')
    expect(() => decodeChallenge(token + '*')).toThrow('brokenLink')
    expect(() => decodeChallenge(encodeChallenge({ ...c, total: 100 }))).toThrow()
    expect(cleanName('  霜\u202e岩\n  ')).toBe('霜岩')
  })
  it('verifies a trial move sequence and refuses a forged score or a move after the finish', () => {
    const t = trialCatalog[70], r = replayTrial(t, t.solution)
    const c = decodeChallenge(encodeChallenge(fromResult(r, '虹晶', 4, { id: t.id, moves: t.solution })))
    expect(verifyTrial(c, t)).toBe(true)
    expect(verifyTrial({ ...c, total: c.total + 1 }, t)).toBe(false)
    expect(verifyTrial({ ...c, moves: [...c.moves!, 0] }, t)).toBe(false)
  })
  it('checks the printed hand and the sum of events in a partial highlight', () => {
    const r = run()
    r.phase = 'play'
    r.board.fill(null)
    place(r, 0, 0, 0, 100)
    const c = fromResult(r, '月石', 0), clip = r.replay!.best!
    expect(verifyHighlight(c, clip)).toBe(true)
    expect(verifyHighlight(c, { ...clip, chips: clip.chips + 99 })).toBe(false)
    expect(verifyHighlight({ ...c, scores: { 0: 0 } }, clip)).toBe(false)
  })
  it('opens different rule versions as exhibitions and retains unknown legacy scores', () => {
    const r = run()
    delete r.deal
    r.round = 7; r.total = 89; r.score = 12
    const legacy = decodeChallenge(encodeChallenge(fromResult(r, '月岩', 0)))
    expect(verdict(legacy, 999)).toBe('friendly')
    expect(legacy.scores).toEqual({ 7: 12 })
    const c = { ...packet(), version: RULES_VERSION + 1 }
    expect(verdict(decodeChallenge(encodeChallenge(c)), 500)).toBe('friendly')
    const s = fresh()
    const old = JSON.parse(encode(s))
    delete old.challenges
    expect(migrate(JSON.stringify(old)).challenges).toEqual({ entries: [] })
  })
  it('matches a reply to the outgoing letter and keeps the latest thirty unique entries', () => {
    const book: ChallengeBook = { entries: [] }
    const c = packet(), token = encodeChallenge(c)
    const sent = rememberChallenge(book, token, true)
    const reply = encodeChallenge({ ...c, name: '星辰', reply: hash(token) })
    const received = rememberChallenge(book, reply, false)
    expect(sent.rival).toBe(reply)
    expect(received.unread).toBe(true)
    received.unread = false
    expect(rememberChallenge(book, reply, false).unread).toBe(false)
    for (let seed = 0; seed < 35; seed++) rememberChallenge(book, encodeChallenge({ ...c, seed }), false)
    expect(book.entries.length).toBe(30)
    expect(decodeChallenge(book.entries[0].token).seed).toBe(34)
  })
  it.each(['adventure', 'trial'])('keeps a cross-version %s reply friendly on the originating version', mode => {
    const trial = trialCatalog[0]
    const attempt = mode === 'trial' ? { id: trial.id, moves: trial.solution } : undefined
    const result = attempt ? replayTrial(trial, attempt.moves) : run()
    const token = encodeChallenge({ ...fromResult(result, '月岩', 0, attempt), version: 2 })
    const book: ChallengeBook = { entries: [] }
    const sent = rememberChallenge(book, token, true)
    const invite = decodeChallenge(token)
    expect(verdict(invite, 0)).toBe('friendly')
    const guest = attempt ? replayTrial(trial, attempt.moves) : acceptRun(invite)
    guest.opponent = attempt ? undefined : token
    const reply = encodeChallenge(fromResult(guest, '星辰', 0, attempt && { ...attempt, opponent: token }))
    const sender = vi.spyOn(model, 'RULES_VERSION', 'get').mockReturnValue(2 as typeof RULES_VERSION)
    try {
      const received = decodeChallenge(reply)
      expect(verdict(received, result.total)).toBe('friendly')
      rememberChallenge(book, reply, false)
      expect(sent.rival).toBe(reply)
      // A cached sender only compares the on-wire rules number. These fixture versions fit one byte normally.
      expect(atob(reply.replaceAll('-', '+').replaceAll('_', '/')).charCodeAt(3)).not.toBe(2)
    } finally { sender.mockRestore() }
  })
})
