import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { checkLeaderboard, leaderboardFile } from './api.mjs'

const credentials = {
  KV_REST_API_URL: 'https://r22c-kv-fixture.invalid/build-only',
  KV_REST_API_TOKEN: 'r22c-private-kv-token-sentinel',
  UPSTASH_REDIS_REST_URL: 'https://r22c-upstash-fixture.invalid/build-only',
  UPSTASH_REDIS_REST_TOKEN: 'r22c-private-upstash-token-sentinel',
}
const names = Object.keys(credentials)
const saved = names.map(name => process.env[name])
const originalNow = Date.now
try {
  assert.deepEqual(await readdir(new URL('../api/', import.meta.url)), ['leaderboard.js'])
  // Exercise the actual build with credentials present. The runtime artifact must be byte-identical.
  Object.assign(process.env, credentials)
  await checkLeaderboard()
  const output = await readFile(leaderboardFile)
  for (const value of Object.values(credentials)) {
    assert(!output.includes(value), 'The API bundle contains a build-time credential')
    if (value.startsWith('https://')) {
      assert(!output.includes(new URL(value).hostname), 'The API bundle contains a build-time Redis host')
    }
  }

  for (const name of names) delete process.env[name]
  const { default: disabled } = await import(leaderboardFile.href)
  const endpoint = 'http://localhost/api/leaderboard'
  const unavailable = await disabled.fetch(new Request(endpoint))
  assert.equal(unavailable.status, 503)
  assert.match(unavailable.headers.get('content-type'), /^application\/json\b/)
  assert.deepEqual(await unavailable.json(), { enabled: false })
  console.log('Pure Node ESM, disabled GET 503 JSON')

  // Bundle the existing TypeScript test fixtures in memory. The deployed file is loaded directly above and below.
  const fixtures = await build({
    stdin: {
      contents: [
        "export { localLeaderboard } from './scripts/leaderboard-server.ts'",
        "export { decodeChallenge } from './src/core/challenge.ts'",
        "export { rankFixture } from './scripts/leaderboard-fixtures.ts'",
      ].join('\n'),
      resolveDir: fileURLToPath(new URL('../', import.meta.url)),
    },
    bundle: true, platform: 'node', format: 'esm', target: 'node22', write: false,
  })
  const fixtureModule = Buffer.from(fixtures.outputFiles[0].contents).toString('base64')
  const { localLeaderboard, rankFixture, decodeChallenge } = await import('data:text/javascript;base64,' + fixtureModule)
  const key = '2026-12-02'
  let stamp = Date.parse(key + 'T13:00:00+08:00')
  Date.now = () => stamp
  const local = await localLeaderboard()
  try {
    process.env.UPSTASH_REDIS_REST_URL = local.url + '/redis'
    process.env.UPSTASH_REDIS_REST_TOKEN = 'localhost-only'
    const { default: enabled } = await import(new URL('?enabled', leaderboardFile).href)
    const { token, score, version, gaps } = rankFixture('daily', key)
    const device = randomUUID()
    const response = await enabled.fetch(new Request(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': '127.0.0.1' },
      body: JSON.stringify({ board: 'daily', key, token, version, gaps, device, name: 4 }),
    }))
    const result = await response.json()
    assert.equal(response.status, 200, JSON.stringify(result))
    assert.deepEqual([result.enabled, result.mine?.score, result.mine?.rank], [true, score, 1])

    const query = new URLSearchParams({ board: 'daily', key, device })
    const lookup = await enabled.fetch(new Request(endpoint + '?' + query))
    const ranks = await lookup.json()
    assert.equal(lookup.status, 200, JSON.stringify(ranks))
    assert.equal(lookup.headers.get('cache-control'), 'no-store')
    assert.deepEqual(ranks.mine, result.mine)
    assert.equal(local.fake.boards.size, 1)
    console.log(`Pure Node ESM, enabled POST and GET 200, score ${score}, rank 1`)

    const fused = JSON.parse(await readFile(new URL('../tests/r23-ranked-fusion.json', import.meta.url), 'utf8'))
    stamp = Date.parse(fused.key + 'T13:00:00+08:00')
    const fusionResponse = await enabled.fetch(new Request(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': '127.0.0.1' },
      body: JSON.stringify({ board: 'daily', key: fused.key, token: fused.token, version, gaps: decodeChallenge(fused.token).actions.map(() => 5), device, name: 4 }),
    }))
    const fusionRank = await fusionResponse.json()
    assert.equal(fusionResponse.status, 200, JSON.stringify(fusionRank))
    assert.equal(fusionRank.mine?.score, fused.score)
    console.log(`Pure Node ESM, fused daily POST 200, score ${fused.score}`)
  } finally { await local.close() }
  console.log('API bundle is current, single-file, and contains no build-time Redis credential sentinels')
} finally {
  Date.now = originalNow
  names.forEach((name, i) => {
    if (saved[i] === undefined) delete process.env[name]
    else process.env[name] = saved[i]
  })
}
