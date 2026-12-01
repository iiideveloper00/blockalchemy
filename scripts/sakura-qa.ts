import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { newLedger } from '../src/core/events/festival'
import sakura from '../src/core/events/sakura/schedule.json'
import { fresh, visit, type Save } from '../src/core/profile'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const port = 4498
const server = await auditServer(false, port)
try {
  const { page, context, url } = await localBrowser(1, port)
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    const session = await context.newCDPSession(page)
    await session.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' })
    await session.send('Network.setBypassServiceWorker', { bypass: true })
    await session.send('Network.setCacheDisabled', { cacheDisabled: true })

    const initial = new Set<string>()
    let measuring = false
    await page.exposeFunction('homePainted', () => { measuring = false })
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (measuring && path.endsWith('.js')) initial.add(path)
    })
    await page.addInitScript(() => {
      if (location.hash.startsWith('#fixture=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(9)))
        history.replaceState(null, '', location.pathname)
      }
      new MutationObserver((_, observer) => {
        if (document.querySelector('.studio')) {
          (window as Window & { homePainted?: () => void }).homePainted?.()
          observer.disconnect()
        }
      }).observe(document, { childList: true, subtree: true })
    })
    const action = (name: string, id?: number) =>
      page.locator('[data-act="' + name + '"]' + (id === undefined ? '' : '[data-n="' + id + '"]')).first()
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    async function shot(name: string) {
      await page.evaluate(async () => {
        const sources = Array.from(document.querySelectorAll<SVGImageElement>('image[href]'), img => img.href.baseVal)
        for (const el of document.querySelectorAll('.feast-banner,.feast-map,.feast-route')) {
          for (const layer of [getComputedStyle(el), getComputedStyle(el, '::before')]) {
            for (const match of layer.backgroundImage.matchAll(/url\("([^"]+)"\)/g)) sources.push(match[1])
          }
        }
        await Promise.all([...document.images].map(img => img.decode()))
        await Promise.all(sources.map(src => {
          const img = new Image()
          img.src = src
          return img.decode()
        }))
      })
      await page.clock.runFor(350)
      await page.screenshot({ path: 'docs/screenshots/r16-' + name + '.png' })
    }

    await page.clock.install({ time: new Date('2027-03-03T00:00:00+08:00') })
    await page.goto(url)
    const preview = page.locator('.feast-preview')
    await preview.waitFor()
    assert.match(await preview.innerText(), /春櫻煉金祭/)
    assert.equal(await preview.locator('time').getAttribute('datetime'), sakura.start)
    await action('settings').click()
    await action('back').click()
    await page.clock.setSystemTime(Date.parse(sakura.start) - 60000)
    await page.clock.fastForward(60000)
    await action('festival', sakura.id).waitFor()
    assert.equal(await preview.count(), 0)

    const day = '2027-04-05'
    const time = Date.parse(day + 'T18:30:00+08:00')
    await page.clock.setSystemTime(time)
    const fixture = fresh(day)
    fixture.profile.tutorial = true
    fixture.profile.stats.runs = 4
    fixture.visits.lastActive = time
    const ledger = newLedger(day)
    ledger.tokens = 53
    ledger.total = { placed: 26, lines: 9, drops: 13, chains: 1 }
    ledger.paid = [0, 1, 2, 3, 4]
    fixture.profile.festivals[sakura.id] = ledger
    await page.goto('about:blank')
    measuring = true
    await page.goto(url + '/#fixture=' + encodeURIComponent(JSON.stringify(fixture)))
    await action('festival', sakura.id).waitFor()
    assert(!measuring && [...initial].some(path => path.includes('/program-')))
    for (const match of readFileSync('dist/index.html','utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)) initial.add(match[1])
    const bytes = [...initial].reduce((sum, path) => sum + gzipSync(readFileSync('dist' + path)).length, 0)
    assert(bytes <= 70000, 'Initial JS gzip ' + bytes)
    await shot('sakura-home')

    await action('festival', sakura.id).click()
    await page.locator('.feast-route').waitFor()
    assert.equal(await page.locator('.feast-route .lit').count(), 5)
    await shot('milestones')
    await action('feast-shop').click()
    assert.equal(await page.locator('.feast-shop article').count(), 6)
    await shot('shop')
    await action('feastPrize', 120).click()
    await action('feastPrize', 120).click()
    await action('feast-map').click()
    assert.equal(await page.locator('[data-act="openTrial"]').count(), 8)
    await action('openTrial', sakura.firstTrial).click()
    await page.locator('[data-tile="0"]').click()
    const box = (await page.locator('#board').boundingBox())!
    // Centre of the T that completes the first blossom's crossing.
    const x = box.x + 5.5 * box.width / 8, y = box.y + 3.5 * box.height / 8
    await page.mouse.click(x, y)
    await page.mouse.click(x, y)
    await page.locator('.trial-verdict').waitFor()
    assert.equal((await saved()).profile.festivals[sakura.id].stars[sakura.firstTrial], 3)
    await action('trials').click()
    await page.locator('.feast-map').waitFor()
    await shot('blossom-atlas')

    await page.clock.setSystemTime(Date.parse(sakura.end) - 60000)
    await page.reload()
    await action('festival', sakura.id).click()
    assert.match(await page.locator('.feast-clock').innerText(), /0天 0時 1分/)
    const before = await saved()
    const exchange = Math.floor(before.profile.festivals[sakura.id].tokens / sakura.perDust)
    assert(exchange > 0)
    // Midnight also pays the ordinary daily sign-in reward.
    visit(before, '2027-04-06')
    await page.clock.fastForward(60001)
    await page.getByRole('heading', { name: '下次見' }).waitFor()
    const closed = (await saved()).profile
    assert.equal(closed.festivals[sakura.id].converted, exchange)
    assert.equal(closed.festivals[sakura.id].tokens, 0)
    assert.equal(closed.sand, before.profile.sand + exchange)
    await action('feast-shop').click()
    assert.match(await action('feastPrize', 120).innerText(), /使用中/)
    await page.reload()
    await action('settings').waitFor()
    const reloaded = (await saved()).profile
    assert.equal(reloaded.sand, closed.sand)
    assert.deepEqual(reloaded.festivals[sakura.id], closed.festivals[sakura.id])
    assert.deepEqual(errors, [])
    console.log({ initialGzip: bytes, converted: exchange, errors: errors.length })
  } finally { await context.close() }
} finally { server.close() }
