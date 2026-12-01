import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { localBrowser } from './mode-browser'
import { auditServer } from './audit-server'

const before = process.argv[2] === 'before'
const server = await auditServer(before, 4492)
try {
  const { page, context, url } = await localBrowser(2, 4492)
  try {
    page.on('pageerror', e => console.error(e))
    const dev = await context.newCDPSession(page)
    await dev.send('Network.enable')
    await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    await dev.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
    await dev.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      // Isolate first navigation from the separate offline install.
      Object.defineProperty(navigator, 'serviceWorker', { value: { register: () => new Promise(() => {}), addEventListener() {} } })
      const observer = new MutationObserver(() => {
        if (document.querySelector('[data-act="settings"]')) {
          observer.disconnect()
          requestAnimationFrame(() => performance.mark('home-ready'))
        }
      })
      observer.observe(document, { childList: true, subtree: true })
    })
    const samples = []
    for (let i = 0; i < 5; i++) {
      await page.goto('about:blank')
      await page.goto(url)
      await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0 && performance.getEntriesByName('home-ready').length > 0)
      const sample = await page.evaluate(() => {
        const ready = performance.getEntriesByName('home-ready')[0].startTime
        const js = performance.getEntriesByType('resource')
          .map(e => e as PerformanceResourceTiming).filter(e => e.name.endsWith('.js') && e.startTime <= ready && e.responseEnd <= ready)
        return { fcp: performance.getEntriesByName('first-contentful-paint')[0].startTime, ready: Math.round(ready), gzip: js.reduce((n, e) => n + e.encodedBodySize, 0), files: js.map(e => new URL(e.name).pathname) }
      })
      await page.locator('[data-act="settings"]').click()
      await page.locator('.v-settings .bar').waitFor()
      const interactive = await page.evaluate(() => new Promise<number>(resolve =>
        requestAnimationFrame(() => resolve(Math.round(performance.now())))))
      assert(sample.gzip > 0)
      if (!before) assert(sample.gzip <= 70000, 'initial gzip exceeds 70 KB')
      samples.push({ ...sample, interactive })
    }
    mkdirSync('docs/audit', { recursive: true })
    writeFileSync('docs/audit/load-' + (before ? 'before' : 'after') + '.json', JSON.stringify(samples, null, 2) + '\n')
    console.log(samples)
  } finally { await context.close() }
} finally { server.close() }
