import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { auditServer } from '../scripts/audit-server'
import config from '../vercel.json'

it('builds signing links for multiple certificates and returns a true 404 without them', async () => {
  mkdirSync('.qa', { recursive: true })
  const dist = mkdtempSync(resolve('.qa', 'assetlinks-'))
  writeFileSync(resolve(dist, 'index.html'), 'game')
  const fingerprint = (pair: string) => Array.from({ length: 32 }, () => pair).join(':')
  const fingerprints = [fingerprint('AB'), fingerprint('CD')]
  const generate = (value: string) => execFileSync(process.execPath, ['scripts/assetlinks.mjs', dist], {
    env: { ...process.env, ANDROID_CERT_SHA256: value },
  })
  generate(fingerprints.join(', ') + ', ' + fingerprints[0].toLowerCase())
  const server = await auditServer(false, 0, dist)
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing test listener')
    const url = 'http://127.0.0.1:' + address.port + '/.well-known/assetlinks.json'
    const response = await fetch(url)
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(await response.json()).toEqual([{
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: 'io.github.iiideveloper00.blockalchemy', sha256_cert_fingerprints: fingerprints },
    }])
    execFileSync(process.execPath, ['scripts/precache.mjs', dist])
    const worker = readFileSync(resolve(dist, 'sw.js'), 'utf8')
    expect(worker).toContain("u.pathname.startsWith('/.well-known/')")
    expect(worker).not.toContain('assetlinks.json')
    expect(config.rewrites).toEqual([{ source: '/privacy', destination: '/privacy.html' }])
    generate('')
    expect(existsSync(resolve(dist, '.well-known/assetlinks.json'))).toBe(false)
    expect((await fetch(url)).status).toBe(404)
    expect(() => generate('not-a-fingerprint')).toThrow()
  } finally { await new Promise<void>(done => server.close(() => done())) }
})
