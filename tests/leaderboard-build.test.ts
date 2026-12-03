import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { resolveConfig } from 'vite'
import { buildRankFixture, fakeCredentials } from '../scripts/leaderboard-build'

const checks = [...Object.keys(fakeCredentials), ...Object.values(fakeCredentials),
  new URL(fakeCredentials.KV_REST_API_URL).hostname, new URL(fakeCredentials.UPSTASH_REDIS_REST_URL).hostname]

it('ships only the build decision and omits the ranking module from the disabled browser output', async () => {
  for (const enabled of [false, true]) {
    const dist = '.qa/r22b-build-test/' + (enabled ? 'enabled' : 'disabled') + '/dist'
    await buildRankFixture(dist, enabled)
    const files = readdirSync(dist, { recursive: true, withFileTypes: true }).filter(file => file.isFile())
    for (const file of files) {
      const bytes = readFileSync(join(file.parentPath, file.name))
      expect(checks.filter(value => bytes.includes(value)), file.name).toEqual([])
      if (!enabled && /\.(js|html|css)$/.test(file.name)) {
        expect(bytes.includes('/api/leaderboard'), file.name).toBe(false)
      }
    }
    expect(files.some(file => /^leaderboard-.*\.js$/.test(file.name))).toBe(enabled)
    const html = readFileSync(join(dist, 'index.html'), 'utf8')
    expect(html).not.toMatch(/leaderboard-.*\.js/)
    const initial = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
    const initialBytes = initial.reduce((sum, [, path]) => sum + gzipSync(readFileSync(join(dist, path))).length, 0)
    expect(initialBytes).toBeGreaterThan(0)
    expect(initialBytes).toBeLessThanOrEqual(70_000)
  }
}, 120_000)

it('accepts either provider URL independently and never treats a token as an enable switch', async () => {
  const names = Object.keys(fakeCredentials) as (keyof typeof fakeCredentials)[]
  const saved = names.map(name => process.env[name])
  try {
    for (const only of names) {
      for (const name of names) {
        if (name === only) process.env[name] = fakeCredentials[name]
        else delete process.env[name]
      }
      const config = await resolveConfig({}, 'build')
      expect(config.define?.__RANK_ENABLED__).toBe(only.endsWith('_URL'))
    }
  } finally {
    names.forEach((name, i) => {
      if (saved[i] === undefined) delete process.env[name]
      else process.env[name] = saved[i]
    })
  }
})
