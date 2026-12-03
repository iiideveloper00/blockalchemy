import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { decodeChallenge } from '../src/core/challenge'
import { boardExpiry, rankPace, verifyRank } from '../src/core/leaderboardReplay'
import { RankOp, RANK_VERSION } from '../src/core/ranking'
import { rankFixture } from './leaderboard-fixtures'
import { localLeaderboard } from './leaderboard-server'

const key = '2026-12-02'
let now = Date.parse(key + 'T13:00:00+08:00')
const { score, ...sample } = rankFixture('daily', key)
const redis = await localLeaderboard(0, true, () => now)
const url = redis.url + '/api/leaderboard'
const post = (device: string) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ board: 'daily', key, name: 4, device, ...sample }) })
async function track(operation: () => Promise<Response>) {
  const before = { ...redis.fake.metrics }
  const response = await operation()
  assert.equal(response.status, 200)
  await response.arrayBuffer()
  return { rest: redis.fake.metrics.rest - before.rest, lua: redis.fake.metrics.redis - before.redis }
}
try {
  const id = randomUUID()
  const first = await track(() => post(id))
  const sameScore = await track(() => post(id))
  redis.seed(RANK_VERSION + ':daily:' + key, randomUUID(), { score: score + 1, hero: 0, name: 4 }, boardExpiry('daily', key))
  const steady = await track(() => post(randomUUID()))
  const board = new URLSearchParams({ board: 'daily', key })
  const publicGet = await track(() => fetch(url + '?' + board))
  board.set('device', id)
  const personalGet = await track(() => fetch(url + '?' + board))
  board.set('device', randomUUID())
  const unrankedGet = await track(() => fetch(url + '?' + board))
  const ai = Array.from({ length: 24 }, (_, i) => {
    const date = '2026-12-' + String(i + 1).padStart(2, '0')
    const start = performance.now()
    const sample = rankFixture('daily', date, i % 2 === 0)
    const computeMs = performance.now() - start
    const actions = decodeChallenge(sample.token).actions!
    const placements = actions.filter(action => action % 16 === RankOp.Place).length
    const fixed = (ticks: number) => rankPace(sample.token, actions.map(() => ticks))
    assert(verifyRank('daily', date, sample.token))
    return { steps: actions.length, placements, computeMs: +computeMs.toFixed(2), bot0ms: fixed(0),
      bot100ms: fixed(1), fast200ms: fixed(2), fast300ms: fixed(3) }
  })
  assert(ai.every(value => !value.bot0ms && !value.bot100ms && value.fast200ms && value.fast300ms))
  const report = { redis: { first, sameScore, steady, publicGet, personalGet, unrankedGet }, ai }
  mkdirSync('docs/audit', { recursive: true })
  writeFileSync('docs/audit/r24-rank-capacity.json', JSON.stringify(report, null, 2) + '\n')
  console.log({ ...report.redis, aiSamples: ai.length,
    placements: [Math.min(...ai.map(r => r.placements)), Math.max(...ai.map(r => r.placements))] })
} finally { await redis.close() }
