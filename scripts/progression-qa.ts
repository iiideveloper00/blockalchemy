import assert from 'node:assert/strict'
import { localBrowser } from './mode-browser'
import { fresh, sync, type Save } from '../src/core/profile'
import { dayKey } from '../src/core/model'
import { chooseNode, newRun, rotate, place } from '../src/core/game'
import { bestMove } from '../src/core/ai'
import { weekly } from '../src/core/calendar'
import { claimStar, tierXP } from '../src/core/progression'
import { trialCatalog } from '../src/core/trialCatalog'
import { form } from '../src/core/shapes'
import { saveKey } from '../src/core/storage'

const { context, page, url } = await localBrowser(1, Number(process.env.QA_PORT ?? 4408))
try {
  const day = '2026-12-02',
    errors: string[] = []
  page.setDefaultTimeout(8000)
  page.setDefaultNavigationTimeout(30000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.setFixedTime(new Date(day + 'T07:00:00Z'))
  await page.addInitScript((key) => {
    if (!location.hash.startsWith('#fixture=')) return
    localStorage.setItem(key, decodeURIComponent(location.hash.slice(9)))
    history.replaceState(null, '', location.pathname)
  }, saveKey)
  async function load(s: Save) {
    await page.goto('about:blank')
    await page.goto(url + '/#fixture=' + encodeURIComponent(JSON.stringify(s)))
    await page.locator('.studio').waitFor()
  }
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as Save, saveKey)
  const act = (a: string, n?: number) =>
    page.locator('[data-act="' + a + '"]' + (n === undefined ? '' : '[data-n="' + n + '"]')).last()
  const click = async (a: string, n?: number) => {
    await act(a, n).tap()
    const destination: Record<string,string> = {
      home: 'home', looks: 'looks', road: 'road', zen: 'zen', daily: 'route',
      openTrial: 'trial', trials: 'trials',
    }
    if (destination[a]) await page.locator('.v-' + destination[a]).waitFor()
  }
  const shot = (name: string) => page.screenshot({ path: 'docs/screenshots/r08-' + name + '.png' })
  async function fits() {
    const outside = await page.evaluate(() => {
      const issues: string[] = []
      for (const el of document.querySelectorAll<HTMLElement>('#screen, #screen button, #overlay button')) {
        if (el.closest('.sky-track')) continue
        const b = el.getBoundingClientRect()
        if (
          b.width &&
          (b.left < -0.5 || b.right > innerWidth + 0.5 || b.top < -0.5 || b.bottom > innerHeight + 0.5)
        )
          issues.push(el.dataset.act || el.className)
      }
      if (
        document.documentElement.scrollHeight > innerHeight ||
        document.documentElement.scrollWidth > innerWidth
      )
        issues.push('document')
      return issues
    })
    assert.deepEqual(outside, [])
  }
  const s = fresh(day),
    p = s.profile
  p.tutorial = true
  p.tips = ['shop', 'potion', 'boss', 'hud', 'route']
  p.settings.speed = 4
  p.sand = 150
  p.sky.xp = 3 * tierXP
  claimStar(p, 0, 0, day)
  p.sky.owned.push(1, 5, 8, 21, 27)
  p.achievements.push(2, 10)
  await load(s)
  await shot('weekly-badge')
  await click('weekly')
  await shot('weekly-rule')
  await click('close')
  await click('road')
  await shot('star-path')
  assert.equal(await page.locator('.star-node').count(), 40)
  await click('starClaim', 1)
  assert((await read()).profile.sky.claimed.includes(1))
  await page.locator('.received .gift-halo').evaluate((el) => {
    el.getAnimations({ subtree: true }).forEach((a) => {
      a.pause()
      a.currentTime = 360
    })
  })
  await shot('star-claim')
  await page.reload()
  await click('road')
  await click('starFocus', 1)
  assert(await act('starClaim', 1).isDisabled())
  const strip = page.locator('.sky-window'),
    bounds = (await strip.boundingBox())!
  const beforeScroll = await strip.evaluate((el) => el.scrollLeft)
  const session = await context.newCDPSession(page)
  try {
    const y = bounds.y + bounds.height * 0.6
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + bounds.width - 24, y }],
    })
    for (let i = 1; i <= 8; i++)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: bounds.x + bounds.width - 24 - i * 25, y }],
      })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForFunction(
      (n) => document.querySelector('.sky-window')!.scrollLeft > n + 60,
      beforeScroll,
    )
  } finally {
    await session.detach()
  }
  await click('starFocus', 39)
  assert(await act('starClaim', 39).isDisabled())
  await page.setViewportSize({ width: 360, height: 640 })
  await fits()
  await click('home')
  await click('looks')
  await click('lookFocus', 4)
  await fits()
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('collection')
  await click('lookGroup', 2)
  await click('lookFocus', 21)
  await click('wearLook', 21)
  await click('back')
  assert.equal((await read()).profile.sky.pot, 1)
  await shot('cauldron')
  // Exercise real loaded adventure trays. The same board makes the surface finishes comparable.
  for (const [index, material] of [2, 3, 5].entries()) {
    const date = index === 1 ? '2026-12-14' : day
    const f = fresh(day)
    f.profile = structuredClone((await read()).profile)
    const r = (f.run = newRun(804, 'apprentice', 0, '', undefined, false, weekly(date)))
    chooseNode(r, r.route.rows[0].indexOf('small'))
    r.phase = 'play'
    for (let j = 0; j < 6; j++) {
      const move = bestMove(r)!
      while (r.tray[move.index]!.spin !== move.spin) assert(rotate(r, move.index))
      place(r, move.index, move.x, move.y)
    }
    sync(f, day)
    await load(f)
    await click('looks')
    await click('lookFocus', material)
    await click('wearLook', material)
    await click('back')
    await click('resume')
    assert.equal((await read()).profile.sky.material, material)
    await page.locator('#board').waitFor()
    await shot('material-' + material)
    if (index < 2) {
      await click('runWeek')
      assert((await page.locator('.sheetbody').innerText()).includes(index ? '石格' : '倍率'))
      await click('close')
      const move = bestMove(r)!,
        tile = r.tray[move.index]!
      const shape = form(tile, r.boss === 'mirror')
      await page.locator('[data-tile="' + move.index + '"]').tap()
      const box = (await page.locator('#board').boundingBox())!
      const x = box.x + ((move.x + shape.w / 2) * box.width) / 8,
        y = box.y + ((move.y + shape.h / 2) * box.height) / 8
      await page.touchscreen.tap(x, y)
      await page.touchscreen.tap(x, y)
      const moved = await read()
      assert.equal(moved.run!.placements, r.placements + 1)
      assert.equal(moved.profile.sky.xp - f.profile.sky.xp, 2 * (1 + moved.run!.lines - r.lines))
      await page.waitForTimeout(950)
      await shot('play-' + r.mutation)
    }
  }
  await load(s)
  await page.setViewportSize({ width: 360, height: 640 })
  await click('trials')
  for (let chapter = 0; chapter < 9; chapter++) {
    if (chapter >= 6) {
      await fits()
      await shot('chapter-' + (chapter + 1))
      const trial = trialCatalog[chapter * 10]
      await click('openTrial', trial.id)
      await fits()
      for (const [turn, cell] of trial.solution.entries()) {
        await click('trialHint')
        const width = Math.sqrt(trial.pattern.length)
        const box = (await page.locator('#board').boundingBox())!
        const shape = form({ ...trial.pieces[turn], id: turn })
        const x = box.x + (((cell % width) + shape.w / 2) * box.width) / width,
          y = box.y + ((Math.floor(cell / width) + shape.h / 2) * box.height) / width
        await page.touchscreen.tap(x, y)
        await page.touchscreen.tap(x, y)
        await page.waitForTimeout(380)
        assert.equal((await read()).modes.trial!.moves[turn], cell)
        if (chapter === 7 && turn === 0) {
          await page.reload()
          await click('trials')
          await click('openTrial', trial.id)
          await shot('nine-board')
        }
      }
      assert.equal((await read()).modes.stars[trial.id], 3)
      await click('trials')
    }
    if (chapter < 8) await click('chapterNext')
  }
  await click('home')
  assert((await read()).profile.sky.xp > s.profile.sky.xp)
  await click('zen')
  const calm = await read(),
    zen = calm.modes.zen!,
    move = bestMove(zen)!
  const size = form(zen.tray[move.index]!),
    box = (await page.locator('#board').boundingBox())!
  await page.locator('[data-tile="' + move.index + '"]').tap()
  for (let i = 0; i < 2; i++)
    await page.touchscreen.tap(
      box.x + ((move.x + size.w / 2) * box.width) / 8,
      box.y + ((move.y + size.h / 2) * box.height) / 8,
    )
  assert.equal((await read()).profile.sky.xp, calm.profile.sky.xp + 1)
  await page.waitForTimeout(900)
  await click('home')
  await click('daily')
  assert.equal((await read()).run?.mutation, weekly(dayKey(Date.parse(day + 'T07:00Z'))))
  assert.deepEqual(errors, [])
  console.log(
    '40 tiers, claims and reload, fittings, two live anomalies, daily opening, chapters 7–9 and 9×9 resume passed. Zero console or page errors.',
  )
} finally {
  await context.close()
}
