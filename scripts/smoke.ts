import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { bestMove } from '../src/core/ai'
import { form } from '../src/core/shapes'
import {
  chooseNode,
  evaluate,
  level,
  newRun,
  nearestPlacement,
  resolveRound,
  startRound,
} from '../src/core/game'
import { grant } from '../src/core/shop'
import { fresh, sync, type Save } from '../src/core/profile'
// Use one dedicated persistent profile throughout. Do not fall back to a temporary profile.
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const profile = 'E:/claude_1000/遊戲/blockalchemy/.chrome-profiles/worker-1'
assert.equal(resolve(root, '.chrome-profiles/worker-1').toLowerCase(), resolve(profile).toLowerCase())
const temp = resolve(root, '.qa/browser-temp')
mkdirSync(temp, { recursive: true })
mkdirSync(resolve(root, '.qa/smoke'), { recursive: true })
process.env.TMP = temp
process.env.TEMP = temp
process.env.TMPDIR = temp
const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.BLOCKALCHEMY_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  args: ['--disable-breakpad', '--disable-crash-reporter', '--no-first-run'],
})
try {
  const page = ctx.pages()[0] ?? (await ctx.newPage()),
    errors: string[] = []
  const haptics: (number | number[])[] = []
  await ctx.exposeFunction('recordTestPulse', (pulse: number | number[]) => haptics.push(pulse))
  await ctx.addInitScript(`Object.defineProperty(navigator, 'vibrate', { configurable: true,
    value(pulse) { window.recordTestPulse(pulse); return true } })`)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const origin = process.env.BLOCKALCHEMY_URL ?? 'http://127.0.0.1:4397'
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
  const shot = (name: string) =>
    page.screenshot({ path: resolve(root, '.qa/smoke/' + name + '.png') })
  const b = (name: string) => page.locator('[data-act="' + name + '"]').last()
  const click = async (name: string) => {
    try {
      await b(name).click({ timeout: 5000 })
    } catch (err) {
      console.error(
        await page.locator('#screen').innerText(),
        await page.locator('#overlay').innerText(),
        errors,
      )
      throw err
    }
  }
  const tapBoard = async (x: number, y: number) => {
    const rect = await page.locator('#board').boundingBox()
    assert(rect)
    await page.touchscreen.tap(rect.x + ((x + 0.5) * rect.width) / 8, rect.y + ((y + 0.5) * rect.width) / 8)
  }
  const drag = async (i: number, x: number, y: number, w: number, h: number) => {
    const t = await page.locator('[data-tile="' + i + '"]').boundingBox(),
      rect = await page.locator('#board').boundingBox()
    assert(t && rect)
    const c = rect.width / 8,
      xx = rect.x + (x + w / 2) * c,
      yy = rect.y + (y + h + 1.5) * c
    const dev = await ctx.newCDPSession(page)
    try {
      const sx = t.x + t.width / 2,
        sy = t.y + t.height / 2
      await dev.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] })
      for (let j = 1; j <= 5; j++)
        await dev.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: sx + ((xx - sx) * j) / 5, y: sy + ((yy - sy) * j) / 5 }],
        })
      await dev.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally {
      await dev.detach()
    }
  }

  const { accessible } = await import('../src/core/route')
  const originURL = new URL(origin)
  assert.equal(originURL.hostname, '127.0.0.1')
  const seed = Array.from({ length: 1000 }, (_, i) => i + 1).find((i) => {
    const route = newRun(i).route
    route.path = [route.rows[0].indexOf('small')]
    return accessible(route, route.rows[1].indexOf('elite'))
  })!
  await ctx.addInitScript((n) => {
    const original = crypto.getRandomValues.bind(crypto)
    Object.defineProperty(crypto, 'getRandomValues', {
      value(a: Uint32Array) {
        if (a instanceof Uint32Array && a.length === 1) {
          a[0] = n
          return a
        }
        return original(a)
      },
    })
  }, seed)
  const storage = await ctx.newCDPSession(page)
  try {
    await storage.send('Storage.clearDataForOrigin', {
      origin,
      storageTypes: 'local_storage,service_workers,cache_storage',
    })
  } finally {
    await storage.detach()
  }
  page.setDefaultTimeout(5000)
  page.setDefaultNavigationTimeout(30000)
  const by = (act: string, n: number) => page.locator('[data-act="' + act + '"][data-n="' + n + '"]')
  const tipOff = async () => {
    const got = page.getByRole('button', { name: '知道了' })
    if (await got.isVisible()) await got.click()
  }
  const checkFit = async () => {
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    )
    for (const box of await page
      .locator('.atlas-field,.atlas-node,[data-act="travel"],.reward-cabinet,.camp-options,#board,.tray')
      .all()) {
      const bounds = await box.boundingBox()
      assert(
        bounds &&
          bounds.x >= 0 &&
          bounds.y >= 0 &&
          bounds.x + bounds.width <= page.viewportSize()!.width + 1 &&
          bounds.y + bounds.height <= page.viewportSize()!.height + 1,
      )
    }
  }
  await page.addInitScript(() => {
    if (location.hash.startsWith('#qa=')) {
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(4)))
      history.replaceState(null, '', location.pathname)
    }
  })
  const fixture = async (r: ReturnType<typeof newRun> | null, adjust?: (s: Save) => void) => {
    const s = fresh()
    s.profile.tutorial = true
    s.profile.tips = ['boss', 'shop', 'potion']
    s.profile.settings.speed = 4
    s.profile.settings.music = 0
    s.run = r
    adjust?.(s)
    // Leave the game before swapping fixtures so pagehide cannot overwrite the new save.
    await page.goto('about:blank')
    await page.goto(origin + '/#qa=' + encodeURIComponent(JSON.stringify(s)))
    if (r) await click('resume')
  }
  async function travel(col: number) {
    await by('focusNode', col).click()
    await click('travel')
  }
  const enter = async () => {
    await tipOff()
    await click('enter')
    await tipOff()
  }
  async function settle() {
    await page.waitForFunction(() => !document.querySelector('#equation.visible,.cinema'))
  }
  await page.goto(origin)
  await click('new')
  const first = page.locator('[data-tile="0"]')
  await first.tap()
  await first.tap()
  assert.equal(await first.getAttribute('aria-pressed'), 'false')
  const box = await first.boundingBox()
  assert(box)
  await page.mouse.move(box.x + 5, box.y + 8)
  await page.mouse.down()
  await page.locator('.tilepreview').waitFor()
  await page.mouse.up()
  await click('close')
  await drag(0, 6, 5, 2, 1)
  await page.locator('.tutnote b', { hasText: '雙重煉成' }).waitFor()
  await first.tap()
  await tapBoard(3, 2)
  await tapBoard(3, 2)
  await page.locator('.brew-banner.multi').waitFor()
  await page.locator('.tutnote b', { hasText: '接上連擊' }).waitFor()
  await first.tap()
  await tapBoard(6, 5)
  await tapBoard(6, 5)
  await page.locator('.brew-banner.chain').waitFor()
  await page.locator('.brew-banner.perfect').waitFor()
  await page.locator('.v-play').waitFor()
  await by('potion', 0).click()
  await page.getByRole('dialog').waitFor()
  await click('close')
  let purchased = false,
    refreshed = false
  for (let step = 0; step < 125; step++) {
    await settle()
    const s = await read(),
      r = s.run!
    if (await b('continueClear').isVisible()) await click('continueClear')
    if (r.phase === 'shop') {
      await tipOff()
      if (r.round === 2) break
      if (!purchased) {
        const i = r.shop.findIndex((o) => o.kind === 'relic' && o.cost <= r.gold)
        assert(i >= 0)
        await by('offer', i).click()
        await click('buy')
        purchased = true
      }
      await click('next')
      const a = (await read()).run!
      for (const [w, h] of [
        [360, 640],
        [390, 844],
        [430, 932],
        [1024, 768],
        [390, 844],
      ]) {
        await page.setViewportSize({ width: w, height: h })
        await checkFit()
        if (w === 360) await shot('route-360x640')
      }
      await page.locator('.route-guide').waitFor()
      await page.screenshot({path: resolve(root, 'docs/screenshots/r07-route-guide.png')})
      await click('forecast')
      await page.getByRole('dialog').waitFor()
      await click('close')
      await travel(a.route.rows[1].indexOf('elite'))
      await enter()
      continue
    }
    if (r.phase === 'reward') {
      assert(r.route.gifts.every((id) => id >= 0))
      await shot('elite-reward')
      await page.locator('[data-act="inspectGift"]').first().click()
      await click('gift')
      await page.locator('.v-route').waitFor()
      await shot('route-to-keeper')
      await travel(0)
      await enter()
      continue
    }
    assert.equal(r.phase, 'play', 'Expected a playable combat during the first floor')
    const m = bestMove(r)
    assert(m)
    const t = r.tray[m.index]!,
      shape = form(t, r.boss === 'mirror')
    const x = m.x + (shape.w - 1) / 2,
      y = m.y + (shape.h - 1) / 2
    await page.locator('[data-tile="' + m.index + '"]').tap()
    // Even-sided pieces have two equally close centers. Tap the upper right/bottom cell to break the tie.
    const aimX = Math.ceil(x),
      aimY = Math.ceil(y)
    const pos = nearestPlacement(r, t, aimX, aimY)!
    await tapBoard(aimX, aimY)
    assert.equal((await read()).run!.turn, r.turn)
    if (!refreshed) {
      await tapBoard((aimX + 4) % 8, (aimY + 3) % 8)
      await page.locator('[data-tile="' + m.index + '"]').tap()
      await page.locator('[data-tile="' + m.index + '"]').tap()
      await tapBoard(aimX, aimY)
      await shot('tap-preview')
    }
    await tapBoard(aimX, aimY)
    await page.waitForFunction(
      (n) => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements > n,
      r.placements,
    )
    assert.equal((await read()).run!.last!.score, evaluate(r, t, pos.x, pos.y).score)
    if (r.round === 0 && (await read()).run!.phase === 'shop') {
      await page.locator('.brew-banner.victory').waitFor()
      await settle()
    }
    if (!refreshed && (await read()).run!.phase === 'play') {
      const saved = (await read()).run!
      await page.reload()
      await click('resume')
      assert.deepEqual((await read()).run, saved)
      refreshed = true
    } else if (await page.locator('#equation.visible').isVisible()) await page.locator('#equation').click()
  }
  assert(purchased && refreshed)
  assert.equal((await read()).run!.round, 2)
  assert.equal((await read()).run!.phase, 'shop')
  await click('next')
  assert.equal(level((await read()).run!), 2)
  const branch = async (kind: 'chest' | 'event' | 'camp') => {
    const r = Array.from({ length: 100 }, (_, i) => newRun(i)).find((r) => r.route.rows[0].includes(kind))!
    await fixture(r)
    await travel(r.route.rows[0].indexOf(kind))
    await page.locator('.v-' + (kind === 'chest' ? 'reward' : kind)).waitFor()
    return (await read()).run!
  }
  await page.setViewportSize({ width: 360, height: 640 })
  await branch('chest')
  await checkFit()
  await shot('chest')
  await click('gift')
  await page.locator('.v-route').waitFor()
  await branch('event')
  await checkFit()
  await shot('event')
  await click('inspectDeal')
  await shot('event-detail')
  await click('close')
  await by('bargain', 1).click()
  const afterEvent = (await read()).run!
  await page.reload()
  await click('resume')
  assert.deepEqual((await read()).run, afterEvent)
  await click('next')
  await branch('camp')
  await checkFit()
  await shot('camp')
  await click('campCut')
  await by('cutFirst', 0).click()
  await by('cutSecond', 1).click()
  assert.equal((await read()).run!.deck.length, 18)
  const late = newRun(37)
  chooseNode(late, late.route.rows[0].indexOf('small'))
  late.phase = 'play'
  late.relics = [0, 19, 42, 67, 69].map((id) => grant(id))
  await fixture(late)
  await checkFit()
  await shot('set-progress')
  await click('setInfo')
  await shot('set-detail')
  await click('close')
  await by('relic', 3).click()
  await shot('legendary')
  await click('close')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await ctx.setOffline(true)
  try {
    await page.reload()
    await click('resume')
    await page.locator('#board').waitFor()
    assert.deepEqual((await read()).run, late)
  } finally {
    await ctx.setOffline(false)
  }
  await fixture(null, (s) => {
    s.profile.mastery[0] = 42
    s.profile.heroes = [0, 1, 2, 3, 4, 5, 6, 7]
  })
  await click('new')
  await click('masterInfo')
  await by('wearSeal', 3).click()
  await shot('mastery')
  assert.equal((await read()).profile.seals[0], 3)
  await click('close')
  await click('back')
  await click('settings')
  await click('lang')
  await click('back')
  await click('new')
  await click('start')
  await checkFit()
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  const endless = newRun(47)
  endless.round = 23
  startRound(endless)
  endless.total = 35000
  endless.score = endless.target
  resolveRound(endless)
  await fixture(endless, (s) => {
    s.profile.endless = { floor: 1, score: 600 }
    sync(s)
  })
  await click('continueClear')
  await page.locator('.cinema[data-scene="ending"] button').click()
  await click('endless')
  assert.deepEqual((await read()).run!.previousEndless, { floor: 1, score: 600 })
  const fin = (await read()).run!
  fin.phase = 'play'
  fin.steps = 1
  fin.score = 0
  fin.total += 1234
  fin.tray = [{ id: 0, spin: 0, shape: 0, element: 0 }, null, null]
  await fixture(fin, (s) => {
    s.awarded = true
    s.profile.endless = { floor: 1, score: 600 }
  })
  await first.tap()
  await tapBoard(1, 1)
  await tapBoard(1, 1)
  await page.locator('.v-end').waitFor()
  await shot('endless-result')
  assert.equal((await read()).profile.endless.score, 1235)
  await click('retry')
  assert.equal((await read()).run!.phase, 'play')
  // Recheck R02 spectacle boundaries on the published UI using a four-line hand.
  const crescendo = newRun(731)
  chooseNode(crescendo, crescendo.route.rows[0].indexOf('small'))
  crescendo.phase = 'play'
  crescendo.target = 1000000
  crescendo.score = 843000
  crescendo.steps = 3
  crescendo.combo = 3
  crescendo.misses = 2
  crescendo.relics = [grant(0), grant(4), grant(23), grant(24)]
  crescendo.tray = [{ id: 0, element: 0, shape: 11, spin: 0 }, null, null]
  for (let y = 0; y < 4; y++)
    for (let x = 1; x < 8; x++) crescendo.board[y * 8 + x] = { element: 0, piece: 0, born: 0 }
  await fixture(crescendo, (s) => {
    s.profile.settings.speed = 1
  })
  assert((await page.locator('.near #score-caption').innerText()).includes('157,000'))
  await first.tap()
  await tapBoard(0, 2)
  assert((await page.locator('#estimate').innerText()).includes('57,280'))
  await shot('tap-clear-preview')
  await Promise.all([
    page.locator('.cinema[data-scene="legend"]').waitFor(),
    tapBoard(0, 2),
  ])
  await settle()
  assert.equal((await read()).run!.last!.score, 57280)
  for (const pulse of [9, 22, [22, 24, 35], [38, 24, 65], [24, 32, 42, 35, 74]])
    assert(
      haptics.some((h) => JSON.stringify(h) === JSON.stringify(pulse)),
      'Missing haptic ' + JSON.stringify(pulse),
    )

  const insets = await ctx.newCDPSession(page)
  try {
    await insets.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 44, bottom: 34, left: 22, right: 22 },
    })
    const padding = await page.locator('.shell').evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.paddingTop, s.paddingBottom, s.paddingLeft, s.paddingRight]
    })
    assert.deepEqual(padding, ['44px', '34px', '22px', '22px'])
    await insets.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
  } finally {
    await insets.detach()
  }
  await fixture(null)
  await click('daily')
  await page.locator('.v-route').waitFor()
  const dailyRun = (await read()).run!
  assert(dailyRun.daily)
  assert.equal(dailyRun.phase, 'route')
  chooseNode(dailyRun, dailyRun.route.rows[0].indexOf('small'))
  dailyRun.phase = 'play'
  dailyRun.relics = []
  dailyRun.steps = 1
  dailyRun.target = 1000000
  dailyRun.tray = [{ id: 0, shape: 0, spin: 0, element: 0 }, null, null]
  await fixture(dailyRun)
  await first.tap()
  await tapBoard(1, 1)
  await tapBoard(1, 1)
  await page.locator('.v-end').waitFor()
  await page.evaluate(
    `Object.defineProperty(navigator,'canShare',{configurable:true,value:data=>data.files?.[0]?.type==='image/png'});
     Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
       document.body.dataset.share=data.files[0].name+' '+data.text
     }})`,
  )
  await click('share')
  if (await b('printCard').isVisible()) await click('printCard')
  if (await b('close').isVisible()) await click('close')
  assert((await page.locator('body').getAttribute('data-share'))?.includes(dailyRun.daily))
  await page.evaluate(
    "Object.defineProperty(navigator,'share',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{document.body.dataset.copied=text}}})",
  )
  await click('share')
  await page.locator('.share-print').waitFor()
  await click('copyScore')
  assert((await page.locator('body').getAttribute('data-copied'))?.includes('https://blockalchemy-six.vercel.app'))
  await click('close')
  await click('retry')
  assert.equal((await read()).run!.daily, dailyRun.daily)
  assert.deepEqual(errors, [])
  console.log(
    'Passed illustrated route, full first floor, elite draft, all noncombat stops, mastery, endless settlement, centered tap, drag, combo, offline resume, mobile and desktop layout. Console and page errors: 0.',
  )
} finally {
  await ctx.close()
}
