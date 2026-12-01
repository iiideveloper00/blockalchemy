// Capture both versions with the same saves and normal UI actions.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { measureVisibleText } from './visible-text'
import { chromium } from 'playwright-core'
import { chooseNode, newRun, place, resolveRound, startRound } from '../src/core/game'
import { fresh, sync, type Save } from '../src/core/profile'
import { relics } from '../src/core/relics'
import { relicText, bossText, heroText, potionText, enchantText } from '../src/i18n/catalog'
import { grant } from '../src/core/shop'
import type { Run } from '../src/core/model'

const version = process.argv[2]
assert(version === 'before' || version === 'after')
const root = resolve('E:/claude_1000/遊戲/blockalchemy')
assert.equal(resolve('.').toLowerCase(), root.toLowerCase())
const origin = process.env.BLOCKALCHEMY_URL || 'http://127.0.0.1:4397'
assert.equal(new URL(origin).hostname, '127.0.0.1')
const temp = resolve(root, '.qa/browser-temp')
mkdirSync(temp, { recursive: true })
process.env.TEMP = process.env.TMP = process.env.TMPDIR = temp
const context = await chromium.launchPersistentContext(resolve(root, '.chrome-profiles/worker-1'), {
  executablePath:
    process.env.BLOCKALCHEMY_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
  serviceWorkers: 'block',
  args: ['--disable-breakpad', '--disable-crash-reporter'],
})

try {
  const page = context.pages()[0] || (await context.newPage())
  const dev = await context.newCDPSession(page)
  await dev.send('Network.enable')
  await dev.send('Network.setBypassServiceWorker', { bypass: true })
  await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.setDefaultTimeout(5000)
  page.setDefaultNavigationTimeout(30000)
  await page.clock.setFixedTime(new Date('2026-12-01T06:00:00Z'))
  await page.addInitScript(() => {
    if (location.hash.startsWith('#qa=')) {
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(4)))
      history.replaceState(null, '', location.pathname)
    }
  })
  const button = (act: string) => page.locator('[data-act="' + act + '"]').first()
  async function load(run: Run | null, setup?: (s: Save) => void) {
    const s: Save = fresh('2026-12-01')
    s.run = run
    s.profile.tutorial = true
    s.profile.tips = ['potion', 'shop', 'boss']
    s.profile.settings.music = 0
    s.profile.settings.sound = 0
    s.profile.seen[0] = [0, 1, 2, 3, 4, 6, 8, 12, 14, 15, 19, 21, 25, 30, 34, 37, 42, 46, 52, 67, 70]
    if (run) sync(s, '2026-12-01')
    setup?.(s)
    await page.goto('about:blank')
    await page.goto(origin + '/#qa=' + encodeURIComponent(JSON.stringify(s)))
    if (run) {
      await button('resume').click()
      await page.locator('#screen:not(.v-home)').waitFor()
    }
  }
  async function fit() {
    const issues = await page.evaluate(() => {
      const problems: string[] = []
      for (const el of document.querySelectorAll<HTMLElement>(
        '#screen, #screen button, #screen main, #screen footer, #screen .stock-ribbon b',
      )) {
        const box = el.getBoundingClientRect()
        if (!box.width || !box.height) continue
        if (
          box.left < -0.5 ||
          box.right > innerWidth + 0.5 ||
          box.top < -0.5 ||
          box.bottom > innerHeight + 0.5 ||
          el.scrollHeight > el.clientHeight + 2 ||
          el.scrollWidth > el.clientWidth + 2 ||
          (el.matches('button') && (box.height < 43.9 || box.width < 43.9))
        )
          problems.push(
            el.className +
              ' ' +
              el.dataset.act +
              ' ' +
              [box.width, box.height, el.scrollWidth, el.clientWidth, el.scrollHeight, el.clientHeight]
                .map(Math.round)
                .join('/'),
          )
      }
      return problems
    })
    assert.deepEqual(issues, [])
  }
  const baseline: Record<string, number> = {
    home: 75,
    alchemist: 85,
    codex: 88,
    clear: 66,
    shop: 120,
    preview: 51,
    victory: 68,
    defeat: 84,
  }
  async function shot(name: string) {
    const { value, count } = await page.evaluate(measureVisibleText)
    console.log(name, count, JSON.stringify(value))
    if (version === 'after') assert(count <= baseline[name] / 2, name + ' exceeds its text budget')
    await page.screenshot({ path: resolve(root, 'docs/screenshots/r04-' + version + '-' + name + '.png') })
    if (version === 'after') {
      await page.setViewportSize({ width: 360, height: 640 })
      await fit()
      await page.setViewportSize({ width: 390, height: 844 })
    }
  }
  await load(null)
  await page.locator(version === 'before' ? '.homejournal' : '.studio').waitFor()
  await shot('home')
  await button('new').click()
  await page.locator('.v-choose').waitFor()
  await shot('alchemist')
  await button('back').click()
  await button('codex').click()
  await page.locator('.v-codex').waitFor()
  await shot('codex')
  const run = newRun(741)
  chooseNode(run, run.route.rows[0].indexOf('small'))
  run.phase = 'play'
  run.gold = 19
  run.steps = 6
  run.relics = [grant(15)]
  run.score = run.target - 8
  run.tray[0] = { id: 0, shape: 0, spin: 0, element: 1 }
  for (let i = 1; i < 8; i++) run.board[i] = { element: 1, piece: 1, born: 0 }
  for (const i of [12, 13, 20, 25, 26, 27, 37, 38, 46])
    run.board[i] = { element: (i % 3) as 0 | 1 | 2, piece: 2, born: 0 }
  const beforeDrop = structuredClone(run)
  await load(run)
  await page.locator('[data-tile="0"]').tap()
  const rect = (await page.locator('#board').boundingBox())!
  for (let i = 0; i < 2; i++)
    await page.touchscreen.tap(rect.x + rect.width / 16, rect.y + rect.height / 16)
  if (version === 'before') await page.locator('.brew-banner.victory').waitFor()
  else {
    await page.locator('.v-clear').waitFor()
    await page.waitForTimeout(850)
  }
  await shot('clear')
  if (version === 'after') await button('continueClear').click()
  await page.locator('.v-shop').waitFor()
  await shot('shop')
  place(run, 0, 0, 0)
  const keeper = structuredClone(run)
  keeper.round = 2
  keeper.order[0] = 'mist'
  startRound(keeper)
  await load(keeper)
  await shot('preview')
  const won = structuredClone(run)
  won.round = 23
  startRound(won)
  won.score = won.target + 210
  won.clears = 15
  won.total = 33880
  resolveRound(won)
  delete won.clearPending // The run result follows acknowledgement of the final stage.
  await load(won)
  await shot('victory')
  const lost = structuredClone(keeper)
  lost.score = lost.target - 282
  lost.phase = 'lost'
  lost.endReason = 'steps'
  lost.steps = 0
  lost.total = 1440
  await load(lost)
  await shot('defeat')
  if (version === 'after') {
    await page.setViewportSize({ width: 360, height: 640 })
    await load(null, (s) => {
      s.profile.daily.progress = [99, 99999, 99]
      s.profile.sand = 40
      s.profile.daily.played = true
    })
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const at = (act: string, n: number) =>
      page.locator('[data-act="' + act + '"][data-n="' + n + '"]').first()
    const click = (a: string) => button(a).click()
    await click('tasks')
    await fit()
    await at('missionInfo', 0).click()
    await click('claim')
    assert((await state()).profile.daily.claimed[0])
    await click('back')
    await click('looks')
    await fit()
    await at('lookGroup', 1).click()
    await at('lookFocus', 14).click()
    await click('wearLook')
    assert.equal((await state()).profile.theme, 2)
    await click('back')
    await click('awards')
    await fit()
    await at('wallPage', 1).click()
    await button('awardInfo').click()
    await click('close')
    await click('back')
    await click('codex')
    for (let tab = 0; tab < 4; tab++) {
      await at('tab', tab).click()
      const length = [relicText, enchantText, bossText, heroText][tab].length
      for (let i = 0; i < Math.ceil(length / 12); i++) {
        if (i) await at('wallPage', i).click()
        await fit()
        assert.equal(await page.locator('[data-act="codexInfo"]').count(), Math.min(12, length - 12 * i))
      }
    }
    await click('back')
    await click('new')
    const card = page.locator('.character-card')
    const box = (await card.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.8, box.y + 70)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.2, box.y + 72, { steps: 5 })
    await page.mouse.up()
    await page.waitForFunction(
      () => document.querySelector('.character-caption h1')?.textContent === '火爐匠',
    )
    assert.equal((await state()).profile.preferredHero, 1)
    await page.keyboard.press('ArrowRight')
    assert(await button('start').isDisabled())
    await click('heroInfo')
    assert((await page.locator('.sheetbody').innerText()).includes('30'))
    await click('close')
    for (let hero = 0; hero < 8; hero++) {
      await page.keyboard.press('ArrowRight')
      await fit()
    }
    await click('back')
    await click('settings')
    await click('lang')
    await click('back')
    await fit()
    await click('new')
    await fit()
    const stock = structuredClone(run)
    delete stock.clearPending
    stock.phase = 'shop'
    stock.gold = 55
    stock.items = ['sand']
    stock.shop = [
      { kind: 'relic', id: 67, cost: 14 },
      { kind: 'relic', id: 4, cost: 14 },
      { kind: 'enchant', id: 11, cost: 5 },
      { kind: 'add', piece: { id: 8, shape: 3, element: 2 }, id: 0, cost: 3 },
      { kind: 'potion', id: 7, cost: 3 },
    ]
    await load(stock, (s) => {
      s.profile.settings.language = 'en'
    })
    await fit()
    await at('offer', 0).click()
    await click('buy')
    assert((await state()).run!.relics.some((it) => it.id === 67))
    await at('relic', 1).click()
    await click('sell')
    await click('confirmSell')
    assert(!(await state()).run!.relics.some((it) => it.id === 67))
    await at('offer', 2).click()
    await click('buy')
    await button('buyTarget').click()
    assert((await state()).run!.shop[2].sold)
    await click('reroll')
    assert.equal((await state()).run!.rerolls, 1)
    const fight = structuredClone(keeper)
    fight.phase = 'play'
    fight.relics = [0, 3, 4, 67, 71].map((id) => grant(id))
    fight.items = ['hammer', 'turn']
    await load(fight)
    await fit()
    assert.equal(await page.locator('.inventory .instrument').count(), 5)
    assert.equal(await page.locator('.potions .specimen').count(), 2)
    const undoRun = structuredClone(beforeDrop)
    undoRun.items = ['sand']
    await load(undoRun)
    const sandBefore = (await state()).profile.sand
    await page.locator('[data-tile="0"]').tap()
    const b = (await page.locator('#board').boundingBox())!
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(b.x + b.width / 16, b.y + b.height / 16)
    await page.locator('.v-clear').waitFor()
    assert.equal((await state()).profile.sand, sandBefore + 1)
    await page.reload()
    await click('resume')
    await page.locator('.v-clear').waitFor()
    assert.equal((await state()).profile.sand, sandBefore + 1)
    await click('continueClear')
    await click('undo')
    assert.equal((await state()).profile.sand, sandBefore)
    assert.equal((await state()).run!.score, undoRun.score)
    assert.equal(relics.length, 72)
    assert.equal(potionText.length, 10)
  }
  assert.deepEqual(errors, [])
  console.log('Passed ' + version + ' visual QA. Console errors and page errors: 0.')
} finally {
  await context.close()
}
