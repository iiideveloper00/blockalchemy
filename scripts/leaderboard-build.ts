import { execFileSync } from 'node:child_process'
import { build } from 'vite'

// Test-only sentinels go through the real Vite configuration without connecting to Redis.
export const fakeCredentials = {
  KV_REST_API_URL: 'https://r22b-kv-fixture.invalid/only-for-build',
  KV_REST_API_TOKEN: 'r22b-private-kv-token-sentinel',
  UPSTASH_REDIS_REST_URL: 'https://r22b-upstash-fixture.invalid/only-for-build',
  UPSTASH_REDIS_REST_TOKEN: 'r22b-private-upstash-token-sentinel',
}

export async function buildRankFixture(outDir: string, enabled: boolean) {
  const names = Object.keys(fakeCredentials) as (keyof typeof fakeCredentials)[]
  const saved = names.map(name => process.env[name])
  try {
    for (const name of names) {
      if (enabled) process.env[name] = fakeCredentials[name]
      else delete process.env[name]
    }
    await build({ logLevel: 'warn', build: { outDir } })
    execFileSync(process.execPath, ['scripts/precache.mjs', outDir])
  } finally {
    names.forEach((name, i) => {
      if (saved[i] === undefined) delete process.env[name]
      else process.env[name] = saved[i]
    })
  }
}
