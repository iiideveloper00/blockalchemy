import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'
import { fresh } from '../src/core/profile'

const port = 4530
// Chromium DevTools Fast4GConditions: 60 ms target RTT with a 2.75 CDP multiplier.
const fast4g = { latency:60 * 2.75, downloadThroughput:9e6 * .9 / 8, uploadThroughput:1.5e6 * .9 / 8 }
let release = 'dist'
const baseline = '.qa/r20-baseline'
const server = await auditServer(false, port, () => release)
try {
  const { page, context, url } = await localBrowser(1, port)
  try {
    page.setDefaultTimeout(60000)
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    const dev = await context.newCDPSession(page)
    await dev.send('Network.enable')
    const save = fresh()
    save.profile.tutorial = true
    save.profile.settings.music = save.profile.settings.sound = 0
    save.profile.workshop.familiar = 0
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(save => {
      if (!location.hash.startsWith('#fixture')) return
      localStorage.setItem('blockalchemy.save', JSON.stringify(save))
      history.replaceState(null, '', '/')
    }, save)
    const reset = async () => {
      await page.goto('about:blank')
      await dev.send('Storage.clearDataForOrigin', {
        origin: url, storageTypes: 'local_storage,service_workers,cache_storage',
      })
      await dev.send('Network.clearBrowserCache')
    }
    const throttle = async (rate: number) => {
      await dev.send('Emulation.setCPUThrottlingRate', {rate})
      await dev.send('Network.emulateNetworkConditions', {
        offline:false,
        ...(rate === 4 ? fast4g : {latency:0, downloadThroughput:-1, uploadThroughput:-1}),
      })
    }
    const measure = async () => {
      const measurement = await page.waitForFunction(() => {
        const stage = document.querySelector('.workshop-panel.workshop-ready > .workshop-stage')
        const familiar = stage?.querySelector('.home-familiar > svg')
        const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime
        if (!familiar || !document.querySelector('.mode-card.label-on-hold') || fcp === undefined ||
            getComputedStyle(stage!).opacity !== '1') return null
        const ready = performance.now()
        return { fcp: Math.round(fcp), familiar: Math.round(ready), elapsed: Math.max(0, Math.round(ready - fcp)) }
      })
      const sample = await measurement.jsonValue()
      assert(sample)
      return sample
    }
    const cold: Awaited<ReturnType<typeof measure>>[] = [], update: typeof cold = []
    for (let i=0; i<5; i++) {
      release = 'dist'
      await reset()
      await throttle(4)
      await dev.send('Network.setBypassServiceWorker', {bypass:true})
      await page.goto(url + '/#fixture', {waitUntil:'domcontentloaded'})
      cold.push(await measure())
      console.log('cold', cold.at(-1))
      await dev.send('Network.setBypassServiceWorker', {bypass:false})
      await throttle(1)
      await reset()
      release = baseline
      await page.goto(url + '/#fixture')
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      release = 'dist'
      await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
      const button = page.locator('[data-act="update"]')
      await button.waitFor()
      await dev.send('Network.clearBrowserCache')
      await throttle(4)
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), button.tap()])
      update.push(await measure())
      console.log('update', update.at(-1))
    }
    const files = [...readFileSync('dist/index.html', 'utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
    const initialGzip = files.reduce((total,[,file]) => total + gzipSync(readFileSync('dist'+file)).length, 0)
    const summarize = (samples: typeof cold) => {
      const times = samples.map(s=>s.elapsed).sort((a,b)=>a-b)
      return { median:times[2], max:times[4], samples }
    }
    const result = { cpuSlowdown:4, fast4g, cold:summarize(cold), update:summarize(update), initialGzip, errors }
    writeFileSync('docs/audit/r20-familiar.json', JSON.stringify(result,null,2)+'\n')
    assert.deepEqual(errors, [])
    assert(initialGzip <= 70000, 'Initial JS gzip exceeds 70 KB')
    assert(result.cold.max <= 1500 && result.update.max <= 1500, 'Familiar missed the 1.5 s deadline')
  } finally { await context.close() }
} finally { server.close() }
