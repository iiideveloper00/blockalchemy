import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Page } from 'playwright-core'
import type { Save } from '../src/core/profile'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const root = '.qa/r10-browser'
mkdirSync(root, { recursive: true })
cpSync('dist', root, { recursive: true })
const html = readFileSync(root + '/index.html', 'utf8')
const files = new Set([...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map(match => match[1]))
assert(files.size > 0)
const bytes = [...files].reduce((n, file) => n + gzipSync(readFileSync(root + file)).length, 0)
assert(bytes <= 70000)
const port = 4496
const server = await auditServer(false, port, root)
try {
  const { context, page, url } = await localBrowser(1, port)
  try {
    const errors: string[] = []
    function watch(p: Page) {
      p.on('pageerror', err => errors.push(err.message))
      p.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    }
    const read = (p: Page) => p.evaluate((): Save => JSON.parse(localStorage.getItem('blockalchemy.save')!))
    watch(page)
    const dev = await context.newCDPSession(page)
    await dev.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' })
    await page.clock.install({ time: new Date('2026-12-31T15:59:50Z') })
    await page.goto(url)
    await page.locator('.v-home').waitFor()
    const eve = await read(page)
    assert.equal(eve.profile.login.day, '2026-12-31')
    assert.equal(eve.profile.sky.season, 0)
    await page.locator('[data-act="weekly"]').tap()
    await page.locator('[role=dialog]').waitFor()
    await page.locator('[data-act="close"]').tap()
    await page.clock.fastForward(12000)
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('blockalchemy.save')!).profile.daily.day === '2027-01-01')
    const jan = await read(page)
    assert.equal(jan.profile.login.streak, 2)
    assert.equal(jan.profile.sand, eve.profile.sand + 2)
    assert.equal(jan.profile.sky.season, 1)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)

    // A background page has booted, but its idle registration work has not run yet.
    const idle = await context.newPage()
    watch(idle)
    await idle.addInitScript(() => {
      const request = window.requestIdleCallback
      window.requestIdleCallback = (work, opts) => opts?.timeout === 2500 ? 0 : request.call(window, work, opts)
      sessionStorage.setItem('qa-loads', String(Number(sessionStorage.getItem('qa-loads')) + 1))
    })
    await idle.goto(url)
    await idle.locator('.v-home').waitFor()
    const latest = await read(idle)
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
    assert.deepEqual(await read(page), latest)

    const sw = root + '/sw.js'
    writeFileSync(sw, readFileSync(sw, 'utf8').replace('blockalchemy-', 'blockalchemy-update-'))
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    await Promise.all([
      page.waitForEvent('domcontentloaded'),
      page.locator('[data-act="update"]').tap(),
    ])
    await idle.waitForFunction(() => Number(sessionStorage.getItem('qa-loads')) === 2, undefined, { timeout: 8000 })
    await idle.locator('.v-home').waitFor()
    await context.setOffline(true)
    await idle.reload()
    await idle.locator('[data-act="trials"]').tap()
    await idle.locator('[data-act="openTrial"]').first().tap()
    await idle.locator('#board').waitFor()
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({
      initialJsGzip: bytes,
      chunks: [...files],
      timeZone: 'America/Los_Angeles',
      midnight: true,
      staleTab: true,
      updateBothTabs: true,
      offlineTrial: true,
      errors,
    }))
  } finally {
    try { await context.setOffline(false) }
    finally { await context.close() }
  }
} finally {
  server.close()
}
