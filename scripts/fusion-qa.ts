import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { bestMove } from '../src/core/ai'
import { brew, recipes } from '../src/core/fusion'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { accessible } from '../src/core/route'
import { form } from '../src/core/shapes'
import { grant, rollShop } from '../src/core/shop'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const day = '2026-12-03'
const port = 4503
const server = await auditServer(false, port)
mkdirSync('docs/screenshots', { recursive: true })
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port)
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', entry => { if (entry.type() === 'error') errors.push(entry.text()) })
    await page.clock.setFixedTime(new Date(day + 'T05:00:00Z'))
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      const hash = location.hash
      if (!hash.startsWith('#save=')) return
      localStorage.clear()
      localStorage.setItem('blockalchemy.save', decodeURIComponent(hash.slice(6)))
      history.replaceState(null, '', '/')
    })
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const act = (name: string, n?: number) => page.locator(`[data-act="${name}"]${n === undefined ? '' : `[data-n="${n}"]`}`).last()
    const tap = (name: string, n?: number) => act(name, n).tap({ timeout: 6000 })
    const at = (view: string) => page.locator('.v-' + view).waitFor({ timeout: 8000 })
    function save() {
      const s = fresh(day)
      s.profile.tutorial = true
      s.profile.tips = ['shop', 'hud', 'route', 'boss', 'potion']
      s.profile.settings.speed = 4
      s.profile.settings.music = s.profile.settings.sound = 0
      return s
    }
    async function load(s: Save) {
      await page.goto('about:blank')
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
      await at('home')
      // Give local fonts time to settle before screenshots and touch coordinates.
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
    }
    function shop() {
      for (let seed = 1; seed < 1000; seed++) {
        const r = newRun(seed, 'smith')
        r.phase = 'shop'
        r.gold = 20
        r.peakGold = 20
        rollShop(r, true)
        if (r.shop.some(o => o.kind === 'relic' && o.id === 19)) return r
      }
      throw Error('No matching seed')
    }
    async function shoot(width: number, id: string) {
      await page.screenshot({ path: `docs/screenshots/r23-${width}-${id}.png` })
    }
    async function openBook() {
      await tap('codex')
      await at('codex')
      await tap('tab', 5)
      await page.locator('.recipe-grid').waitFor()
      assert.equal(await page.locator('.recipe-grid .recipe-tile').count(), 12)
    }
    for (const [width, height] of [[390, 844], [360, 640]]) {
      await page.setViewportSize({ width, height })
      const s = save()
      s.run = shop()
      s.profile.workshop.familiar = 0
      await load(s)
      await tap('resume')
      await at('shop')
      assert.equal(await page.locator('.fusion-badge').count(), 1)
      const badge = await page.locator('.fusion-badge').boundingBox()
      assert(badge && badge.width >= 36 && badge.y + badge.height < height)
      await shoot(width, 'badge')
      await tap('offer', s.run.shop.findIndex(o => o.kind === 'relic' && o.id === 19))
      await tap('buy')
      await page.locator('.fusion-links .brewing').waitFor({ state: 'attached' })
      assert.equal(await act('fuse').count(), 0)
      await page.locator('.bought-flight').waitFor({ state: 'detached' })
      await shoot(width, 'brewing')
      await tap('next')
      await at('route')
      const route = (await read()).run!.route
      const col = route.rows[0].findIndex((kind, i) => kind === 'small' && accessible(route, i))
      await tap('focusNode', col)
      await at('play')
      let moves = 0
      while ((await read()).run!.phase === 'play') {
        const r = (await read()).run!
        const m = bestMove(r)
        assert(m && m.spin === r.tray[m.index]!.spin && moves++ < 20)
        const tray = page.locator(`[data-tile="${m.index}"]`)
        const tile = (await tray.boundingBox())!
        const shape = form(r.tray[m.index]!, r.boss === 'mirror')
        const board = (await page.locator('#board').elementHandle())!
        const b = (await board.boundingBox())!
        const x = b.x + (m.x + shape.w / 2) * b.width / 8
        const y = b.y + (m.y + shape.h + 1.5) * b.height / 8
        await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2)
        await page.mouse.down()
        await page.mouse.move(x, y, { steps: 4 })
        await page.mouse.up()
        await page.waitForFunction(value => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements > value,
          r.placements, { timeout: 6000 })
        await page.waitForFunction(el => !el.isConnected, board, { timeout: 8000 })
        await board.dispose()
      }
      await at('clear')
      await tap('continueClear')
      await at('shop')
      await page.locator('.fusion-links .brewed').waitFor({ state: 'attached' })
      await act('fuse', 0).waitFor()
      await shoot(width, 'ready')
      await tap('fuse', 0)
      await page.locator('dialog.fusion-scene').waitFor()
      const stage = page.locator('.fusion-stage')
      await stage.evaluate(el => el.getAnimations({ subtree: true }).forEach(animation => {
        animation.pause()
        animation.currentTime = 560
      }))
      await shoot(width, 'scene-mid')
      await stage.evaluate(el => el.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 1170 }))
      await shoot(width, 'scene-end')
      if (await stage.isVisible()) await stage.tap()
      await page.locator('dialog.fusion-scene').waitFor({ state: 'detached' })
      const after = await read()
      assert.equal(after.run!.relics[0].id, 72)
      assert.deepEqual(after.profile.recipes, [0])
      await shoot(width, 'sage-slot')
      await tap('relic', 0)
      await page.locator('.fusion-origin').waitFor()
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.sheet')!).opacity === '1')
      await shoot(width, 'sage-info')
      for (const n of [0, 4, 12]) {
        const p = save()
        p.profile.recipes = recipes.map((_, i) => i).slice(0, n)
        p.profile.equipped = n ? [0, 19, 15, 16, 52, 45] : []
        await load(p)
        await openBook()
        assert.equal(await page.locator('.recipe-grid .discovered').count(), n)
        await shoot(width, 'book-' + n)
        if (n === 4) {
          await act('recipeInfo', 0).click()
          await page.locator('.fusion-origin').waitFor({ timeout: 8000 })
        }
      }
      const chest = save()
      chest.run = newRun(31, 'smith')
      chest.run.route.rows[0][0] = 'chest'
      assert(chooseNode(chest.run, 0))
      chest.run.route.gifts = [19, 1, 2]
      chest.profile.recipes = [0]
      await load(chest)
      await tap('resume')
      await at('reward')
      const known = act('inspectGift', 19).locator('.fusion-badge .sage-instrument')
      assert(await known.isVisible())
      const reduced = save()
      reduced.run = shop()
      reduced.run.relics.push(grant(19))
      brew(reduced.run)
      reduced.profile.settings.reducedMotion = true
      reduced.profile.workshop.familiar = 2
      await load(reduced)
      await tap('resume')
      await tap('fuse', 0)
      const still = page.locator('dialog.fusion-scene.still')
      await still.waitFor()
      assert.equal(await still.evaluate(el => el.getAnimations({ subtree: true }).length), 0)
      await shoot(width, 'reduced')
      console.log(`${width}×${height}: badge ${badge.width}×${badge.height}, cleared via ${moves} placements, 11 screenshots`)
    }
    assert.deepEqual(errors, [])
    const html = readFileSync('dist/index.html', 'utf8')
    const startup = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(match => match[1])
    const gzip = [...new Set(startup)].reduce((sum, file) => sum + gzipSync(readFileSync('dist' + file)).length, 0)
    assert(gzip <= 70_000, 'Initial HTML scripts and module preloads exceed 70 KB: ' + gzip)
    assert(startup.every(path => !path.includes('fusionShow')))
    console.log('Initial JS:', gzip, 'gzip bytes')
  } finally { await context.close() }
} finally { server.close() }
