import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { chooseNode, newRun, startRound } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { grant } from '../src/core/shop'
import { bosses, type Boss, type Run } from '../src/core/model'
import { measureVisibleText } from './visible-text'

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
const deadline = setTimeout(() => void context.close(), 120_000)
try {
  const page = context.pages()[0] || (await context.newPage())
  page.setDefaultTimeout(6500)
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setBypassServiceWorker', { bypass: true })
  await page.addInitScript(() => {
    if (location.hash.startsWith('#qa=')) {
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(4)))
      history.replaceState(null, '', location.pathname)
    }
  })
  async function load(run: Run, setup?: (s: Save) => void) {
    const s = fresh('2026-12-01')
    s.run = run
    s.profile.tutorial = true
    s.profile.tips = ['boss', 'potion', 'shop']
    if (version === 'after') s.profile.tips.push('hud')
    setup?.(s)
    await page.goto('about:blank')
    await page.goto(origin + '/#qa=' + encodeURIComponent(JSON.stringify(s)))
    await page.locator('[data-act="resume"]').click()
    await page.locator('#screen:not(.v-home)').waitFor()
  }
  const run = newRun(741)
  chooseNode(run, run.route.rows[0].indexOf('small'))
  run.phase = 'play'
  run.gold = 19
  run.steps = 14
  run.relics = [grant(15)]
  run.score = 86
  run.tray[0] = { id: 0, shape: 0, spin: 0, element: 1 }
  for (let i = 1; i < 8; i++) run.board[i] = { element: 1, piece: 1, born: 0 }
  for (const [e, cells] of [
    [0, [17, 18, 25]],
    [2, [44, 45, 52, 53]],
    [3, [39, 47, 55]],
    [1, [56, 57]],
  ] as const)
    for (const i of cells) run.board[i] = { element: e, piece: 2, born: 0 }
  await load(run)
  await page.locator('#board').waitFor()
  await page.waitForTimeout(250)
  const { count, value } = await page.evaluate(measureVisibleText)
  console.log(version, count, JSON.stringify(value))
  const path = (name: string) => resolve(root, 'docs/screenshots/r05-' + name + '.png')
  await page.screenshot({ path: path(version + '-play') })
  if (version === 'after') {
    assert(count <= 63 / 2)
    const click = (a: string) =>
      page
        .locator('[data-act="' + a + '"]')
        .last()
        .click()
    const snap = async (selector: string) =>
      (await page.locator(selector).screenshot()).toString('base64')
    async function contact(name: string, photos: string[], columns: number, w: number, h: number) {
      const data = await page.evaluate(
        async ({ photos, columns, w, h }) => {
          const canvas = document.createElement('canvas')
          canvas.width = columns * w
          canvas.height = Math.ceil(photos.length / columns) * h
          const ctx = canvas.getContext('2d')!
          ctx.fillStyle = '#17242c'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          for (let i = 0; i < photos.length; i++) {
            const img = new Image()
            img.src = 'data:image/png;base64,' + photos[i]
            await img.decode()
            ctx.drawImage(img, (i % columns) * w, Math.floor(i / columns) * h, w, h)
          }
          return canvas.toDataURL().split(',')[1]
        },
        { photos, columns, w, h },
      )
      writeFileSync(path(name), Buffer.from(data, 'base64'))
    }
    async function fit() {
      const invalid = await page.evaluate(() => {
        const errors: string[] = []
        for (const el of document.querySelectorAll<HTMLElement>(
          '#screen, #board, .hud, .horizon, .tray, #screen button',
        )) {
          const b = el.getBoundingClientRect()
          if (!b.width || !b.height) continue
          if (
            b.x < -0.5 ||
            b.y < -0.5 ||
            b.right > innerWidth + 0.5 ||
            b.bottom > innerHeight + 0.5 ||
            (!el.matches('.horizon') &&
              (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2))
          )
            errors.push(el.className || el.id)
        }
        if (
          document.documentElement.scrollHeight > innerHeight ||
          document.documentElement.scrollWidth > innerWidth
        )
          errors.push('page')
        return errors
      })
      assert.deepEqual(invalid, [])
    }
    async function dropFirst() {
      await page.locator('[data-tile="0"]').tap()
      const b = (await page.locator('#board').boundingBox())!
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(b.x + b.width / 16, b.y + b.height / 16)
    }
    const plates: string[] = []
    for (let i = 0; i < 8; i++) {
      const stage = structuredClone(run)
      stage.round = i * 3
      await load(stage)
      assert.equal(await page.locator('.horizon').getAttribute('data-biome'), String(i))
      plates.push((await page.screenshot()).toString('base64'))
    }
    await contact('biomes', plates, 2, 292, 633)
    const keeper = (id: Boss, region: number) => {
      const r = structuredClone(run)
      r.round = region * 3 + 2
      r.order[region] = id
      r.route.path = [0, 1, 0]
      startRound(r)
      r.phase = 'play'
      return r
    }
    for (const id of bosses) {
      const r = keeper(id, id === 'mist' ? 1 : id === 'narrow' ? 3 : 0)
      await load(r)
      assert.equal(await page.locator('#screen').getAttribute('data-keeper'), id)
      assert(await page.locator('.rule-seal').isVisible())
      if (id === 'stone') assert.equal(r.board.filter((x) => x?.element === 4).length, 6)
      if (id === 'mist') assert.equal(await page.locator('.tray .veiled').count(), 2)
      if (['stone', 'mist', 'narrow'].includes(id)) await page.screenshot({ path: path('keeper-' + id) })
      await click('stageRule')
      assert(await page.locator('.sheetbody p').isVisible())
      await click('close')
    }
    const duel = keeper('stone', 3)
    duel.board = structuredClone(run.board)
    for (let i = 9; i < 16; i++) duel.board[i] = { element: 1, piece: 1, born: 0 }
    duel.tray[0] = { id: 0, shape: 2, spin: 0, element: 1 }
    duel.combo = 3
    duel.target = 9000
    const faces: string[] = []
    await load(duel)
    faces.push(await snap('.pilot.combo'))
    duel.steps = 3
    await load(duel)
    faces.push(await snap('.pilot.tense'))
    await dropFirst()
    assert(await page.locator('.keeper-key.struck').count())
    faces.push(await snap('.pilot.cheer'))
    duel.target = 700
    duel.score = 640
    duel.daily = '2026-12-01'
    await load(duel)
    await dropFirst()
    faces.push(await snap('.pilot.victory'))
    await contact('expressions', faces, 4, 108, 108)
    await page.locator('.v-clear').waitFor()
    await page.evaluate(
      "Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}); true",
    )
    await click('share')
    const card = page.locator('img.share-print')
    await card.waitFor()
    const png = await card.evaluate(async (img) => {
      const el = img as HTMLImageElement
      await el.decode()
      if (el.naturalWidth !== 1080 || el.naturalHeight !== 1350) throw Error('PNG dimensions')
      const blob = await (await fetch(el.src)).blob()
      const reader = new FileReader()
      const data = new Promise<string>(
        (ok) => (reader.onload = () => ok(String(reader.result).split(',')[1])),
      )
      reader.readAsDataURL(blob)
      return data
    })
    writeFileSync(path('share-card'), Buffer.from(png, 'base64'))
    await click('close')
    await load(run, (s) => {
      s.profile.tips = s.profile.tips.filter((t) => t !== 'hud')
    })
    assert(await page.locator('.hud-legend').isVisible())
    await page.locator('.hud-legend').waitFor({ state: 'detached', timeout: 12000 })
    await page.reload()
    await click('resume')
    assert(!(await page.locator('.hud-legend').isVisible()))
    await click('pause')
    await click('settings')
    await click('reducedMotion')
    await click('back')
    await click('close')
    const frozen = () =>
      page
        .locator('.panorama')
        .evaluate((el) => [
          getComputedStyle(el).animationName,
          getComputedStyle(el.nextElementSibling!).animationName,
        ])
    assert.deepEqual(await frozen(), ['none', 'none'])
    await page.setViewportSize({ width: 360, height: 640 })
    await fit()
    await load(keeper('mist', 1))
    await fit()
    await page.setViewportSize({ width: 390, height: 844 })
    // Compare the same drag with and without the composited background.
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    try {
      for (const reduced of [false, true]) {
        await load(run, (s) => {
          s.profile.settings.reducedMotion = reduced
        })
        assert.equal((await frozen())[0] === 'none', reduced)
        const t = (await page.locator('[data-tile="0"]').boundingBox())!
        const b = (await page.locator('#board').boundingBox())!
        await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
        await page.mouse.down()
        await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8)
        assert(await page.locator('.ghost').isVisible())
        const samples = page.evaluate<number[]>(`new Promise(resolve=>{
        const intervals = []
        let last = 0
        function tick(time) {
          if (last) intervals.push(time-last)
          last = time
          if (intervals.length === 120) resolve(intervals)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })`)
        for (let i = 0; i < 6; i++)
          await page.mouse.move(b.x + b.width * (i % 2 ? 0.1 : 0.9), b.y + b.height * (0.5 + 0.05 * i), {
            steps: 24,
          })
        const times = (await samples).sort((a, b) => a - b)
        console.log(
          '4x CPU drag (%s), 120 frames: median=%s ms, p95=%s ms, >50ms=%d',
          reduced ? 'static' : 'animated',
          times[59].toFixed(1),
          times[113].toFixed(1),
          times.filter((n) => n > 50).length,
        )
        await page.mouse.up()
      }
    } finally {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    }
    await load(keeper('mist',1))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.deepEqual(await frozen(), ['none', 'none'])
  }
  assert.deepEqual(errors, [])
  console.log('Console and page errors: 0')
} finally {
  clearTimeout(deadline)
  await context.close()
}
