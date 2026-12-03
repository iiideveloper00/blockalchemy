import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eventSchedules } from '../scripts/event-data'
import { rankFixture } from '../scripts/leaderboard-fixtures'
import { localLeaderboard } from '../scripts/leaderboard-server'
import { decodeChallenge, encodeChallenge, maxRankActions } from '../src/core/challenge'
import { schedules } from '../src/core/eventSchedules'
import { boardExpiry, boardKey, verifyRank } from '../src/core/leaderboardReplay'
import { RANK_VERSION } from '../src/core/ranking'
import { fromEnv, leaderboardHandler } from '../src/server/leaderboard'

const initial = Date.parse('2026-12-02T13:00:00+08:00')
const key = '2026-12-02', week = '2026-11-30', previous = '2026-12-01'
const first = rankFixture('daily', key), second = rankFixture('daily', key, true)
const wire = (...args: Parameters<typeof rankFixture>) => {
  const { token, version, gaps } = rankFixture(...args)
  return { token, version, gaps }
}
const device = randomUUID()
const valid = { board: 'daily', key, token: first.token, version: RANK_VERSION, gaps: first.gaps, device, name: 4 }
let now = initial, local: Awaited<ReturnType<typeof localLeaderboard>>
let url: string

beforeEach(async () => {
  now = initial
  local = await localLeaderboard(0, true, () => now)
  url = local.url + '/api/leaderboard'
})
afterEach(() => local.close())
const post = (input: unknown = valid) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
})
const top = (board = 'daily', date = key) => fetch(url + '?' + new URLSearchParams({ board, key: date }))
const get = (board = 'daily', date = key, own: string = device) =>
  fetch(url + '?' + new URLSearchParams({ board, key: date, device: own }))

describe('global rankings', () => {
  it('accepts verified daily and weekly runs and returns separate ranks', async () => {
    const daily = await post()
    expect(daily.status).toBe(200)
    expect(daily.headers.get('cache-control')).toBe('no-store')
    expect((await daily.json()).mine).toMatchObject({ rank: 1, score: first.score })
    const other = randomUUID()
    expect((await post({ ...valid, device: other, token: second.token, gaps: second.gaps })).status).toBe(200)
    const ranks = await (await get()).json()
    expect(ranks.total).toBe(2)
    expect((await (await top()).json()).top.map((r: { score: number }) => r.score)).toEqual([first.score, second.score].sort((a, b) => b - a))
    expect(ranks.mine).toMatchObject({ score: first.score, names: ['晨光飛羽', 'Dawn Feather'] })
    expect(JSON.stringify(ranks)).not.toContain(other)
    const fixedWeek = rankFixture('weekly', week)
    expect((await post({ ...valid, board: 'weekly', key: week, token: fixedWeek.token, gaps: fixedWeek.gaps })).status).toBe(200)
    expect((await (await get('weekly', week)).json()).mine.score).toBe(fixedWeek.score)
    expect([...local.fake.boards.values()].map(b => b.expires)).toEqual([
      boardExpiry('daily', key) * 1000, boardExpiry('weekly', week) * 1000,
    ])
  })

  it('replays the official daily festival variant from the shared calendar', async () => {
    expect(schedules).toEqual(eventSchedules)
    const festival = '2026-12-15'
    now = Date.parse(festival + 'T00:00:00+08:00')
    const run = rankFixture('daily', festival)
    expect(decodeChallenge(run.token).festival?.id).toBe(schedules.at(-1)!.id)
    const response = await post({ ...valid, key: festival, token: run.token, gaps: run.gaps })
    expect(response.status).toBe(200)
    expect((await response.json()).mine.score).toBe(run.score)
  })

  it('returns 50 leaders and the seven adjacent ranks for a player below the fold', async () => {
    for (let n = 65; n >= 1; n--) {
      local.seed(RANK_VERSION + ':daily:' + key, n === 55 ? device : randomUUID(), { score: 100 - n, hero: 0, name: 3 },
        boardExpiry('daily', key))
    }
    const { mine, nearby, total } = await (await get()).json()
    expect((await (await top()).json()).top).toHaveLength(50)
    expect(total).toBe(65)
    expect(mine.rank).toBe(55)
    expect(nearby.map((r: { rank: number }) => r.rank)).toEqual([52, 53, 54, 55, 56, 57, 58])
  })

  it('keeps the best result during concurrent updates and accepts a nickname reroll on that result', async () => {
    expect(first.score).not.toBe(second.score)
    const ordered = [first, second].sort((a, b) => b.score - a.score)
    const submits = await Promise.all(ordered.map((r, name) => post({ ...valid, token: r.token, gaps: r.gaps, name })))
    expect(submits.map(r => r.status)).toEqual([200, 200])
    expect((await (await get()).json()).mine).toMatchObject({ rank: 1, score: ordered[0].score, name: 0 })
    expect((await post({ ...valid, token: ordered[0].token, gaps: ordered[0].gaps, name: 53 })).status).toBe(200)
    const data = await (await get()).json()
    expect(data.total).toBe(1)
    expect(data.mine).toMatchObject({ score: ordered[0].score, name: 53 })
  })

  it.each([
    ['forged total and stage score', (c: ReturnType<typeof decodeChallenge>) => {
      c.total++
      c.scores[Object.keys(c.scores)[0] as unknown as number]++
    }],
    ['illegal action', (c: ReturnType<typeof decodeChallenge>) => { c.actions![1] = 15 }],
    ['wrong seed', (c: ReturnType<typeof decodeChallenge>) => { c.seed++ }],
    ['wrong hero', (c: ReturnType<typeof decodeChallenge>) => { c.hero = (c.hero + 1) % 8 }],
    ['wrong heat', (c: ReturnType<typeof decodeChallenge>) => { c.heat = 1 }],
    ['wrong mutation', (c: ReturnType<typeof decodeChallenge>) => { c.mutation = 'comet' }],
    ['wrong festival', (c: ReturnType<typeof decodeChallenge>) => { c.festival = { id: 1, chance: 3 } }],
    ['incomplete replay', (c: ReturnType<typeof decodeChallenge>) => { c.actions!.pop() }],
    ['arbitrary name inside token', (c: ReturnType<typeof decodeChallenge>) => { c.name = 'Extra' }],
  ])('rejects %s even with a freshly encoded seal', async (_, change) => {
    const challenge = decodeChallenge(first.token)
    change(challenge)
    expect((await post({ ...valid, token: encodeChallenge(challenge) })).status).toBe(422)
  })

  it('rejects tokens for another period, wrong dates, invalid UUIDs, free-form and out-of-range names', async () => {
    for (const input of [
      { key: previous }, { key: '2026-02-30' }, { board: 'weekly', key }, { device: 'bad' },
      { name: 'free text' }, { name: 64 }, { score: 1 },
    ]) expect((await post({ ...valid, ...input })).status).toBe(400)
    expect((await post({ ...valid, ...wire('daily', previous) })).status).toBe(422)
    expect((await get('daily', key, 'bad')).status).toBe(400)
  })

  it('rejects oversized bodies with and without a declared length', async () => {
    expect((await post({ ...valid, token: 'x'.repeat(12288) })).status).toBe(413)
    const handle = leaderboardHandler(local.store, 'test', () => now)
    const body = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(12289)); c.close() } })
    const request = new Request(url, {
      method: 'POST', body, headers: { 'Content-Type': 'application/json' }, duplex: 'half',
    } as RequestInit)
    expect((await handle(request, '127.0.0.2')).status).toBe(413)
  })

  it('caps the operation count and aborts a replay that reaches 200 ms', () => {
    const challenge = decodeChallenge(first.token)
    challenge.actions = Array(maxRankActions + 1).fill(0)
    expect(() => encodeChallenge(challenge)).toThrow()
    let tick = 0
    expect(verifyRank('daily', key, first.token, () => tick += 100)).toBeUndefined()
  })

  it('limits each hashed IP to ten submissions per minute across boards', async () => {
    for (let n = 0; n < 10; n++) expect((await post()).status).toBe(200)
    const limited = await post({ ...valid, board: 'weekly', key: week, ...wire('weekly', week) })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBe('60')
    const [hash] = local.fake.limits.keys()
    expect(hash).toMatch(/^rank:\{rank\}:post:[0-9a-f]{64}$/)
    expect(hash).not.toContain('127.0.0.1')
    now += 60_000
    expect((await post()).status).toBe(200)
    now += 86_400_000
    await post({ ...valid, key: '2026-12-03', ...wire('daily', '2026-12-03') })
    const tomorrow = [...local.fake.limits.keys()].at(-1)!
    expect(tomorrow.split(':').at(-1)).not.toBe(hash.split(':').at(-1))
  })

  it('allows 60 GETs per IP per minute across boards and keeps POST and other IPs independent', async () => {
    const handle = leaderboardHandler(local.store, 'test', () => now)
    const query = (board: 'daily' | 'weekly', date: string) =>
      new Request(url + '?' + new URLSearchParams({ board, key: date, device }))
    const read = (ip = '192.0.2.10') => handle(query('daily', key), ip)
    for (let i = 0; i < 59; i++) expect((await read()).status).toBe(200)
    expect((await handle(query('weekly', week), '192.0.2.10')).status).toBe(200)
    const limited = await read()
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBe('60')
    expect(limited.headers.get('cache-control')).toBe('no-store')
    expect((await read('192.0.2.11')).status).toBe(200)
    const submission = () => new Request(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(valid),
    })
    expect((await handle(submission(), '192.0.2.10')).status).toBe(200)
    const keys = [...local.fake.limits.keys()]
    expect(keys.filter(key => key.includes(':get:'))).toHaveLength(2)
    expect(keys.every(key => /^rank:\{rank\}:(get:\d+:|post:)[0-9a-f]{64}$/.test(key))).toBe(true)
    now += 60_000
    expect((await read()).status).toBe(200)
  })

  it('accepts the previous day and week until exactly ten minutes after the Taiwan rollover', async () => {
    now = Date.parse(key + 'T00:09:59+08:00')
    const yesterday = { ...valid, key: previous, ...wire('daily', previous) }
    expect((await post(yesterday)).status).toBe(200)
    now += 1000
    expect((await post(yesterday)).status).toBe(400)
    now = Date.parse('2026-12-07T00:09:59+08:00')
    expect(boardKey('weekly', now)).toBe('2026-12-07')
    const lastWeek = { ...valid, board: 'weekly', key: week, ...wire('weekly', week) }
    expect((await post(lastWeek)).status).toBe(200)
    now += 1000
    expect((await post(lastWeek)).status).toBe(400)
  })

  it('turns off GET and POST without a complete Redis environment pair', async () => {
    const handle = fromEnv({ KV_REST_API_URL: 'https://example.com', UPSTASH_REDIS_REST_TOKEN: 'test' })
    for (const method of ['GET', 'POST', 'DELETE']) {
      const response = await handle(new Request(url, { method }), '127.0.0.1')
      expect(response.status).toBe(503)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).toEqual({ enabled: false })
    }
  })
})

it('uses the same independent version in the request and Redis key, and rejects old formats', async () => {
  const legacy = await post({ board: 'daily', key, token: first.token, device, name: 4 })
  expect(legacy.status).toBe(409)
  expect(await legacy.json()).toEqual({ enabled: true, code: 'rank-update-required', version: RANK_VERSION })
  expect((await post({ ...valid, version: RANK_VERSION + 1 })).status).toBe(409)
  expect(local.fake.metrics.rest).toBe(0)
  expect((await post()).status).toBe(200)
  expect([...local.fake.boards.keys()]).toEqual(['rank:{rank}:' + RANK_VERSION + ':daily:' + key + ':scores'])
})

it('rejects fabricated fast or malformed pace and accepts the conservative boundary', async () => {
  for (const gaps of [first.gaps.map(() => 0), first.gaps.map(() => 1), first.gaps.slice(1), first.gaps.map(() => 301)]) {
    const response = await post({ ...valid, gaps })
    expect(response.status).toBe(422)
    expect((await response.json()).code).toBe('rank-pace')
  }
  expect((await post({ ...valid, gaps: first.gaps.map(() => 2) })).status).toBe(200)
})

it('caps unique devices across boards for each Taiwan day and preserves a known device', async () => {
  const devices = Array.from({ length: 20 }, () => randomUUID())
  for (const [i, device] of devices.entries()) {
    if (i === 10) now += 60000
    expect((await post({ ...valid, device })).status).toBe(200)
  }
  now += 60000
  const stranger = randomUUID(), weekly = { ...valid, board: 'weekly', key: week, ...wire('weekly', week) }
  const capped = await post({ ...weekly, device: stranger })
  expect(capped.status).toBe(429)
  expect((await capped.json()).code).toBe('rank-device-limit')
  expect((await post({ ...weekly, device: devices[0] })).status).toBe(200)
  now += 86_400_000
  expect((await post({ ...weekly, device: stranger })).status).toBe(200)
})

it('deletes this device from active and historical versions and rejects delayed replays', async () => {
  const peer = randomUUID()
  expect((await post()).status).toBe(200)
  expect((await post({ ...valid, device: peer })).status).toBe(200)
  expect((await post({ ...valid, board: 'weekly', key: week, ...wire('weekly', week) })).status).toBe(200)
  local.seed('3:daily:' + previous, device, { score: 9, hero: 1, name: 4 }, boardExpiry('daily', previous), true)
  const remove = () => fetch(url, {
    method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device }),
  })
  for (let i = 0; i < 2; i++) expect(await (await remove()).json()).toEqual({ enabled: true, deleted: true })
  expect((await (await get()).json()).mine).toBeNull()
  expect((await (await get()).json()).total).toBe(1)
  expect((await (await get('weekly', week)).json()).mine).toBeNull()
  expect([...local.fake.boards.values()].some(board => board.members.has(device))).toBe(false)
  expect((await (await get('daily', key, peer)).json()).mine).toBeTruthy()
  expect((await post()).status).toBe(410)
})

it('caches only anonymous top rows and sends one Redis request for each typical submit', async () => {
  const seed = randomUUID()
  local.seed(RANK_VERSION + ':daily:' + key, seed, { score: first.score + 1, hero: 0, name: 4 }, boardExpiry('daily', key))
  expect((await post()).status).toBe(200)
  expect(local.fake.metrics).toEqual({ rest: 1, redis: 5 })
  const publicBoard = await top()
  expect(publicBoard.headers.get('cache-control')).toBe('public, s-maxage=30, stale-while-revalidate=60')
  const snapshot = await publicBoard.json()
  expect(snapshot).toMatchObject({ mine: null, nearby: [], total: 2 })
  expect(JSON.stringify(snapshot)).not.toContain(seed)
  expect((await get()).headers.get('cache-control')).toBe('no-store')
})
