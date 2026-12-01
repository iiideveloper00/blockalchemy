import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { bestMove } from '../src/core/ai'
import { form } from '../src/core/shapes'
import { evaluate, legal, visible } from '../src/core/game'
import type { Save } from '../src/core/profile'
// Use one dedicated persistent profile throughout. Do not fall back to a temporary profile.
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const profile = 'E:/claude_1000/遊戲/blockalchemy/.chrome-profiles/worker-1'
assert.equal(resolve(root, '.chrome-profiles/worker-1').toLowerCase(), resolve(profile).toLowerCase())
const temp = resolve(root, '.qa/browser-temp')
mkdirSync(temp, { recursive: true })
mkdirSync(resolve(root, 'docs/screenshots'), { recursive: true })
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
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const origin = process.env.BLOCKALCHEMY_URL ?? 'http://127.0.0.1:4397'
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
  const shot = (name: string) => page.screenshot({ path: resolve(root, 'docs/screenshots/' + name + '.png') })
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
  // Fix only the initial seed, so the first shop offers the Tide Flask on every run.
  await page.addInitScript(
    "const originalRandom=crypto.getRandomValues.bind(crypto);Object.defineProperty(crypto,'getRandomValues',{value(a){if(a instanceof Uint32Array&&a.length===1){a[0]=9;return a}return originalRandom(a)}})",
  )
  // Isolate the local smoke origin in this dedicated persistent profile.
  assert.equal(new URL(origin).hostname, '127.0.0.1')
  await page.goto('about:blank')
  const storage = await ctx.newCDPSession(page)
  try {
    await storage.send('Storage.clearDataForOrigin', {
      origin,
      storageTypes: 'local_storage,service_workers,cache_storage',
    })
  } finally {
    await storage.detach()
  }
  await page.goto(origin)
  await shot('01-workshop')
  await click('new')
  await page.locator('.v-tutorial').waitFor()
  await shot('02-tutorial')
  await drag(0, 6, 5, 2, 1)
  await click('afterLesson')
  await click('start')
  await click('enter')
  await shot('03-crucible')
  let triggered = false,
    bought = false,
    reloaded = false,
    dragged = false
  for (let turn = 0; turn < 150; turn++) {
    const s = await read(),
      r = s.run
    assert(r)
    if (r.phase === 'shop') {
      await page.locator('.v-shop').waitFor()
      if (!bought) {
        await shot('04-shop')
        await page.locator('[data-act="offer"][data-n="0"]').click()
        await click('buy')
        bought = true
      }
      if (r.clears >= 3 && triggered) break
      await click('next')
      await click('enter')
      continue
    }
    assert.equal(r.phase, 'play', 'Unexpected end on first floor')
    const move = bestMove(r)
    assert(move, 'No move remaining')
    const tile = r.tray[move.index]!,
      shape = form(tile, r.boss === 'mirror'),
      old = r.placements
    if (!dragged && move.y + shape.h < 7) {
      await drag(move.index, move.x, move.y, shape.w, shape.h)
      dragged = true
    } else {
      await page.locator('[data-tile="' + move.index + '"]').tap()
      await click('selectTile')
      const rect = await page.locator('#board').boundingBox()
      assert(rect)
      await page.touchscreen.tap(
        rect.x + ((move.x + 0.5) * rect.width) / 8,
        rect.y + ((move.y + 0.5) * rect.width) / 8,
      )
    }
    await page.waitForFunction(
      (n) => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements > n,
      old,
      { timeout: 3000 },
    )
    const settled = await read()
    if (!triggered && settled.run!.last!.triggers.length && bought) {
      await page.locator('.slot.proc').first().waitFor({ timeout: 1500 })
      await shot('05-catalyst')
      triggered = true
    }
    if (!reloaded && settled.run!.score > 0 && settled.run!.phase === 'play') {
      await page.reload()
      await click('resume')
      const resumed = (await read()).run!
      assert.deepEqual(
        [resumed.board, resumed.tray, resumed.score],
        [settled.run!.board, settled.run!.tray, settled.run!.score],
      )
      reloaded = true
    } else
      await page.waitForFunction(() => !document.querySelector('#equation.visible'), {}, { timeout: 2500 })
  }
  const result = (await read()).run!
  assert(result.clears >= 3 && bought && triggered && reloaded && dragged)
  if (result.phase === 'shop') {
    await click('next')
    await click('enter')
  }
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(100)
    const layout = await page.evaluate(() => ({
      overflow:
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight,
      small: [...document.querySelectorAll('button')]
        .filter((el) => el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().height < 43.9)
        .map((el) => el.outerHTML),
      out: [...document.querySelectorAll('#screen button,#board')]
        .filter(
          (el) =>
            el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().bottom > innerHeight + 1,
        )
        .map((el) => el.tagName),
    }))
    assert.deepEqual(layout, { overflow: false, small: [], out: [] })
  }
  const safeArea = await ctx.newCDPSession(page)
  try {
    await safeArea.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 44, bottom: 34, left: 22, right: 22 },
    })
    const insets = await page.locator('.shell').evaluate((el) => {
      const css = getComputedStyle(el)
      return [css.paddingTop, css.paddingBottom, css.paddingLeft, css.paddingRight]
    })
    assert.deepEqual(insets, ['44px', '34px', '22px', '22px'])
    await safeArea.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
  } finally {
    await safeArea.detach()
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click('pause')
  await click('home')
  await page.setViewportSize({ width: 360, height: 640 })
  for (const lang of ['zh', 'en']) {
    if (lang === 'en') {
      await click('settings')
      await click('lang')
      await click('back')
    }
    for (const section of ['tasks', 'codex', 'awards', 'looks', 'stats', 'settings']) {
      await click(section)
      const clipped = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            '#screen button,#screen .entry,#screen .row,#screen .scroll,#screen .theme-card',
          ),
        ]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 2 ||
              (el.matches('button') && el.getBoundingClientRect().height < 43.9),
          )
          .map((el) => el.innerText),
      )
      assert.deepEqual(clipped, [], section)
      await click('back')
    }
  }
  await click('settings')
  await click('lang')
  await click('back')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('settings')
  await click('lang')
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  await click('lang')
  await click('back')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await ctx.setOffline(true)
  await page.reload()
  await click('resume')
  await page.locator('#board').waitFor()
  await ctx.setOffline(false)
  // Play the daily to a result using ordinary controls, then exercise the share boundary locally.
  await click('pause')
  await click('home')
  await click('daily')
  await click('replace')
  await click('enter')
  for (let i = 0; i < 130; i++) {
    const r = (await read()).run!
    if (r.phase === 'lost' || r.phase === 'won') break
    if (r.phase === 'shop') {
      await click('next')
      await click('enter')
      continue
    }
    let least = Infinity,
      move: { index: number; cell: number } | undefined
    r.tray.forEach((t, index) => {
      if (!t || !visible(r, index)) return
      for (let cell = 0; cell < 64; cell++) {
        if (!legal(r, t, cell % 8, cell >> 3)) continue
        const score = evaluate(r, t, cell % 8, cell >> 3).score
        if (score < least) {
          least = score
          move = { index, cell }
        }
      }
    })
    if (!move) {
      await click('blocked')
      await click('giveUp')
      continue
    }
    await page.locator('[data-tile="' + move.index + '"]').tap()
    await click('selectTile')
    const rect = await page.locator('#board').boundingBox()
    assert(rect)
    await page.touchscreen.tap(
      rect.x + (((move.cell % 8) + 0.5) * rect.width) / 8,
      rect.y + (((move.cell >> 3) + 0.5) * rect.width) / 8,
    )
    await page.waitForFunction(
      (n) => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements > n,
      r.placements,
    )
    await page.waitForFunction(() => !document.querySelector('#equation.visible'))
  }
  await page.locator('.v-end').waitFor()
  await shot('06-daily-result')
  await page.evaluate(
    "Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{document.body.dataset.share=JSON.stringify(data)}})",
  )
  await click('share')
  const shared = await page.locator('body').getAttribute('data-share')
  assert(shared?.includes('每日挑戰') && shared.includes(origin))
  await page.evaluate(
    "Object.defineProperty(navigator,'share',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{document.body.dataset.copied=text}}})",
  )
  await click('share')
  const copied = await page.locator('body').getAttribute('data-copied')
  assert(copied?.includes(origin) && copied.includes('每日挑戰'))
  assert.deepEqual(errors, [])
  console.log(
    'Passed mobile flow, first floor, visible catalyst, exact resume, offline reload, viewport sizes, bilingual menus, daily result/share and browser console.',
  )
} finally {
  await ctx.close()
}
