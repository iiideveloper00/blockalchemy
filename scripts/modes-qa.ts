import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { localBrowser } from './mode-browser'
import { fresh, encode, visit, type Save } from '../src/core/profile'
import { saveKey, backupKey } from '../src/core/storage'
import { form } from '../src/core/shapes'
import { bestMove } from '../src/core/ai'
import { trialCatalog } from '../src/core/trialCatalog'
import { chooseNode, newRun } from '../src/core/game'
import { eventChoice } from '../src/core/events'
import { newZen } from '../src/core/modes'
import { dayKey } from '../src/core/model'

const { context, url, page } = await localBrowser(1, 4406)
try {
  page.setDefaultTimeout(5500)
  page.setDefaultNavigationTimeout(30000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(
    ({ saveKey, backupKey }) => {
      if (!location.hash.startsWith('#fixture=')) return
      const f = JSON.parse(decodeURIComponent(location.hash.slice(9)))
      localStorage.setItem(saveKey, f.main)
      if (f.backup) localStorage.setItem(backupKey, f.backup)
      else localStorage.removeItem(backupKey)
      if (f.quota)
        Storage.prototype.setItem = () => {
          throw new DOMException('Quota full', 'QuotaExceededError')
        }
      history.replaceState(null, '', location.pathname)
    },
    { saveKey, backupKey },
  )
  async function fixture(main: string, backup?: string, quota = false) {
    await page.goto('about:blank')
    await page.goto(url + '/#fixture=' + encodeURIComponent(JSON.stringify({ main, backup, quota })), {
      waitUntil: 'domcontentloaded',
    })
    await page.locator('.studio').waitFor()
  }
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as Save, saveKey)
  const click = (a: string, n?: number) =>
    page
      .locator('[data-act="' + a + '"]' + (n === undefined ? '' : '[data-n="' + n + '"]'))
      .last()
      .click()
  const shot = (name: string) => page.screenshot({ path: resolve('docs/screenshots/r06-' + name + '.png') })
  async function fit() {
    const problems = await page.evaluate(() => {
      const errors: string[] = []
      if (
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight
      )
        errors.push('page')
      for (const el of document.querySelectorAll<HTMLElement>(
        '#screen button,#board,.tray,.mode-vista,.star-atlas,.mode-rack',
      )) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        if (r.x < -0.5 || r.y < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
          errors.push(el.className)
        if (el.tagName === 'BUTTON' && (r.width < 43.9 || r.height < 43.9))
          errors.push('target ' + el.className)
      }
      return errors
    })
    assert.deepEqual(problems, [])
  }
  const tapCell = async (x: number, y: number) => {
    const b = (await page.locator('#board').boundingBox())!
    await page.touchscreen.tap(b.x + ((x + 0.5) * b.width) / 8, b.y + ((y + 0.5) * b.height) / 8)
  }
  const save = fresh()
  save.profile.tutorial = true
  await fixture(encode(save))
  await fit()
  await shot('home')
  await click('trials')
  await fit()
  for (const [id, image] of [
    [0, 'empty'],
    [1, 'burst'],
    [2, 'score'],
  ] as const) {
    await click('openTrial', id)
    await fit()
    await shot(image)
    if (id === 0) {
      await click('trialHint')
      await shot('hint')
      await click('trialHint')
      assert.equal((await read()).modes.hints.used, 1)
      const t = trialCatalog[0],
        cell = t.solution[0]
      await tapCell(cell % 8, cell >> 3)
      await tapCell(cell % 8, cell >> 3)
      await page.locator('.trial-verdict').waitFor()
      assert.equal((await read()).modes.stars[0], 3)
      await shot('stars')
    }
    await click('trials')
    if (id === 0) await shot('map')
  }
  await page.setViewportSize({ width: 360, height: 640 })
  for (let chapter = 0; chapter < 6; chapter++) {
    await fit()
    await click('openTrial', chapter * 10 + 9)
    await fit()
    await click('modeInfo')
    await click('close')
    await click('trials')
    await click('chapterNext')
  }
  await click('home')
  await fit()
  await click('zen')
  await fit()
  await page.setViewportSize({ width: 390, height: 844 })
  for (let n = 0; n < 11; n++) {
    const r = (await read()).modes.zen!,
      m = bestMove(r)!
    const shape = form(r.tray[m.index]!)
    const x = m.x + Math.floor((shape.w - 1) / 2),
      y = m.y + Math.floor((shape.h - 1) / 2)
    await page.locator('[data-tile="' + m.index + '"]').tap()
    await tapCell(x, y)
    await tapCell(x, y)
    await page.waitForFunction(
      ({ saveKey, n }) => JSON.parse(localStorage.getItem(saveKey)!).modes.zen.turn > n,
      { saveKey, n },
    )
    await page.waitForTimeout(910)
  }
  await shot('zen')
  const zen = (await read()).modes.zen
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  try {
    await page.reload()
    await click('zen')
    assert.deepEqual((await read()).modes.zen, zen)
    await click('home')
    await click('trials')
    await click('openTrial', 52)
    await fit()
  } finally {
    await context.setOffline(false)
  }
  // A constrained mid-session board must play on and serialize the half-board release.
  const calmSave = fresh()
  calmSave.run = newRun(730)
  const calm = (calmSave.modes.zen = newZen(5))
  calm.board = calm.board.map((_, i) =>
    ((i % 8) + (i >> 3)) % 2 === 0 ? { element: 2, piece: 1, born: 0 } : null,
  )
  calm.tray = [{ id: 0, shape: 0, spin: 0, element: 1 }, { id: 1, shape: 19, spin: 0, element: 2 }, null]
  await fixture(encode(calmSave))
  await click('zen')
  await page.locator('[data-tile="0"]').tap()
  await tapCell(1, 0)
  await tapCell(1, 0)
  const released = await read()
  assert.equal(released.modes.zen!.board.filter(Boolean).length, 16)
  assert.deepEqual(released.run, calmSave.run)
  await page.reload()
  await click('zen')
  await click('zenSummary')
  await click('zenEnd')
  assert.equal((await read()).modes.zen, null)
  // The fourth hint is a real wallet debit, persists on reload and is free to reopen.
  visit(calmSave)
  calmSave.profile.sand = 2
  calmSave.profile.settings.language = 'en'
  calmSave.modes.hints = { day: dayKey(), used: 3 }
  await fixture(encode(calmSave))
  await page.setViewportSize({ width: 360, height: 640 })
  await fit()
  await click('trials')
  await fit()
  await click('openTrial', 1)
  await fit()
  await click('trialHint')
  assert.equal((await read()).profile.sand, 1)
  await page.reload()
  await click('trials')
  await click('openTrial', 1)
  await click('trialHint')
  assert.equal((await read()).profile.sand, 1)
  await click('trialReset')
  assert.deepEqual((await read()).modes.trial, { id: 1, moves: [] })
  calmSave.modes.trial = { id: 3, moves: [16] }
  await fixture(encode(calmSave))
  await click('trials')
  await click('openTrial', 3)
  await click('trialHint')
  assert.equal((await read()).profile.sand, 2)
  assert.match(await page.locator('#toast').innerText(), /No solution/)
  // Silver and bronze detours reach the correct verdict while preserving a better map record.
  for (const { id, path, rating, previous } of [
    { id: 6, path: [36, 20, 44], rating: 2, previous: 0 },
    { id: 16, path: [19, 36, 34, 43, 47], rating: 1, previous: 3 },
  ]) {
    const saved = fresh()
    saved.modes.trial = { id, moves: path.slice(0, -1) }
    saved.modes.stars[id] = previous
    await fixture(encode(saved))
    await click('trials')
    await click('openTrial', id)
    await page.locator('[data-tile="0"]').tap()
    const cell = path.at(-1)!
    await tapCell(cell % 8, cell >> 3)
    await tapCell(cell % 8, cell >> 3)
    const stars = page.locator('.trial-verdict .stars')
    await stars.waitFor()
    assert((await stars.getAttribute('aria-label'))?.includes(String(rating)))
    assert.equal((await read()).modes.stars[id], Math.max(previous, rating))
  }
  // A mist keeper formerly exhausted Chrome's renderer when leaving this exact event.
  const journey = fresh()
  const mist = (journey.run = newRun(3189693218))
  journey.profile.settings.language = 'en'
  journey.profile.settings.reducedMotion = true
  assert.equal(mist.order[0], 'mist')
  assert(chooseNode(mist, 2) && eventChoice(mist, 1))
  await fixture(encode(journey))
  await click('resume')
  await click('next')
  await click('focusNode', 2)
  await click('stopInfo')
  await click('close')
  await page.reload()
  await click('resume')
  await click('forecast')
  await click('close')
  // Startup, action and reload paths with malformed, incompatible and unwritable storage.
  save.run = newRun(606)
  save.profile.sand = 77
  await fixture('{', encode(save))
  await click('resume')
  await page.locator('.v-route').waitFor()
  await page.reload()
  await click('settings')
  await click('backup')
  await click('restoreBackup')
  assert.equal((await read()).run?.seed, 606)
  const future = JSON.stringify({ version: 91, profile: {} })
  await fixture(future, encode(save))
  await click('zen')
  await click('home')
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), saveKey), future)
  await click('settings')
  await click('backup')
  await click('restoreBackup')
  assert.equal((await read()).run?.seed, 606)
  await fixture(encode(save), undefined, true)
  await click('zen')
  await page.locator('#board').waitFor()
  assert.equal((await read()).modes.zen, null)
  assert.deepEqual(errors, [])
  console.log(
    'Passed 6 maps, 60 nodes, 3 goals, hint replay, stars, zen, mobile layout, offline resume, corrupt/future/quota and explicit restore. 0 browser errors.',
  )
} finally {
  await context.close()
}
