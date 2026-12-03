import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Request } from 'playwright-core'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { brew, recipes } from '../src/core/fusion'
import { chooseNode, evaluate, nearestPlacement, newRun } from '../src/core/game'
import { boardExpiry } from '../src/core/leaderboardReplay'
import { fresh, type Save } from '../src/core/profile'
import { RANK_VERSION } from '../src/core/ranking'
import { grant, rollShop } from '../src/core/shop'
import { storeWords } from '../src/i18n/store'
import { auditServer } from './audit-server'
import { buildRankFixture } from './leaderboard-build'
import { localLeaderboard } from './leaderboard-server'
import { localBrowser } from './mode-browser'
import { storeArtwork, storeOverview } from './play-store-art'

const names = ['01-board', '02-catalyst', '03-fusion', '04-recipes', '05-daily', '06-friends']
const accents = ['#4c3a46', '#285454', '#583650', '#463d59', '#304d59', '#593c4d']
const folder = 'docs/store/play', proofs = 'docs/screenshots'
const release = '.qa/r24b-play/dist'
const day = '2026-12-02', port = 4546
const time = Date.parse(day + 'T12:00:00+08:00')
const device = '00000000-0000-4000-8000-000000000004'

function setupBattle() {
  const run = newRun(86, 'smith')
  assert(chooseNode(run, run.route.rows[0].indexOf('small')))
  run.phase = 'play'
  run.target = 82000
  run.score = 3200
  run.combo = 8
  run.turn = 7
  run.steps = 5
  run.board = run.board.map((_, cell) => cell >= 8 && cell < 40 && cell % 8 !== 4
    ? { element: 0, piece: cell, born: 0 } : null)
  run.tray[0] = { id: 1, shape: 11, spin: 0, element: 0 }
  run.relics = [0, 4, 9, 19, 20].map(id => grant(id))
  // This round has already shown its cinematic. Capture the regular scoring sequence.
  run.replay = { round: run.round, shownRound: run.round, recent: [] }
  assert(run.tray[0])
  const hand = evaluate(run, run.tray[0], 4, 1)
  assert(hand.lines.length === 4 && hand.score >= 10000 && hand.triggers.length >= 3)
  return run
}

const index = readFileSync('dist/index.html', 'utf8')
const initial = new Set([...index.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(([, path]) => path))
const initialGzip = [...initial].reduce((sum, file) => sum + gzipSync(readFileSync('dist' + file)).length, 0)
assert(initialGzip > 0 && initialGzip <= 70000)

mkdirSync(folder + '/en', { recursive: true })
mkdirSync(proofs, { recursive: true })
execFileSync(process.execPath, ['scripts/icons.mjs', '--play'])
await buildRankFixture(release, true)
const rank = await localLeaderboard(0, true, () => time)
const ranks = [98420, 86110, 75500, 69880, 62115, 59480]
for (const [i, score] of ranks.entries()) {
  const id = '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0')
  rank.seed(RANK_VERSION + ':daily:' + day, id, { score, hero: [6, 3, 2, 1, 0, 7][i], name: [38, 29, 18, 4, 9, 51][i] },
    boardExpiry('daily', day))
}
const server = await auditServer(false, port, release, rank.url)
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port, 3)
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.location().url + ' ' + message.text())
    })
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(30000)
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.clock.install({ time })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      if (!location.hash.startsWith('#save=')) return
      const { save, rank } = JSON.parse(decodeURIComponent(location.hash.slice(6)))
      localStorage.setItem('blockalchemy.save', JSON.stringify(save))
      if (rank) localStorage.setItem('blockalchemy-rank', JSON.stringify(rank))
      else localStorage.removeItem('blockalchemy-rank')
      history.replaceState(null, '', '/')
    })
    const act = (name: string, n?: number) => page.locator('[data-act="' + name + '"]' +
      (n === undefined ? '' : '[data-n="' + n + '"]')).last()
    const tap = (name: string, n?: number) => act(name, n).tap()
    const view = (name: string) => page.locator('.v-' + name).waitFor()
    const fonts = () => page.evaluate(() => document.fonts.ready.then(() => undefined))
    const svgAnimations = (selector: string, elapsed: number) => page.locator(selector).evaluate((root, elapsed) => {
      for (const animation of root.getAnimations({ subtree: true })) {
        animation.pause()
        animation.currentTime = elapsed
      }
    }, elapsed)
    const pauseClock = async () => {
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100))
    }
    const save = (lang: 'zh' | 'en') => {
      const s = fresh(day)
      s.profile.tutorial = true
      s.profile.tips = ['shop', 'hud', 'route', 'boss', 'potion']
      Object.assign(s.profile.settings, { language: lang, speed: 1, music: 0, sound: 0 })
      return s
    }
    async function load(s: Save, ranked = false) {
      await page.bringToFront()
      await page.goto('about:blank')
      const rank = ranked ? { device, name: 4, queue: [], seen: true } : null
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify({ save: s, rank })), {
        waitUntil: 'domcontentloaded',
      })
      await view('home')
    }
    const dataUrl = (file: string) => 'data:image/' + (file.endsWith('.jpg') ? 'jpeg' : 'png') +
      ';base64,' + readFileSync(file).toString('base64')
    const capture = async (style?: string) => 'data:image/png;base64,' + (await page.screenshot({ style })).toString('base64')
    const write = (file: string, data: string) => writeFileSync(file, Buffer.from(data, 'base64'))
    const overview: string[][] = []
    const output = await context.newPage()
    await output.setViewportSize({ width: 360, height: 640 })
    await output.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<style>body{margin:0}img{display:block;width:360px;height:640px}</style><img alt="">')

    for (const lang of ['zh', 'en'] as const) {
      await page.setViewportSize({ width: 390, height: 620 })
      const shots: string[] = []
      const playing = save(lang)
      playing.run = setupBattle()
      await load(playing)
      await tap('resume'); await view('play')
      await page.locator('.round-banner').waitFor({ state: 'detached' })
      await fonts()
      const board = (await page.locator('#board').boundingBox())!
      const cell = board.width / 8
      const anchor = [1, 2, 3, 4].find(y => nearestPlacement(playing.run!, playing.run!.tray[0]!, 4, y)?.y === 1)!
      assert(Number.isInteger(anchor))
      const x = board.x + 4.5 * cell, y = board.y + (anchor + .5) * cell
      await page.locator('[data-tile="0"]').tap()
      await page.touchscreen.tap(x, y)
      await page.locator('#estimate').waitFor()
      await pauseClock()
      await page.touchscreen.tap(x, y)
      await page.clock.runFor(365)
      assert(await page.locator('[data-relic].proc').count() >= 3)
      assert(await page.locator('.flying').count() > 0)
      await page.locator('.flying').evaluateAll(labels => labels.forEach(label => {
        for (const motion of label.getAnimations()) {
          motion.pause()
          motion.currentTime = 112
        }
      }))
      shots[1] = await capture()
      await page.clock.runFor(230)
      assert(Number((await page.locator('#score').innerText()).replaceAll(',', '')) >= 10000)
      assert(await page.locator('.score-float.tier-3').isVisible())
      await svgAnimations('.score-float', 180)
      shots[0] = await capture()
      await page.clock.resume()
      console.log('Captured scoring and catalyst sequence', lang)

      const forging = save(lang)
      const shop = newRun(31, 'smith')
      shop.phase = 'shop'
      shop.gold = 20
      shop.relics.push(grant(19))
      rollShop(shop, true)
      brew(shop)
      forging.run = shop
      await load(forging)
      await tap('resume')
      await act('fuse', 0).waitFor()
      await fonts()
      await tap('fuse', 0)
      await page.locator('.fusion-scene[open]').waitFor()
      await pauseClock()
      await svgAnimations('.fusion-scene', 890)
      assert.equal(await page.locator('.fusion-sage').isVisible(), true)
      shots[2] = await capture('.fusion-scene::backdrop { background: #27213945; }')
      await page.clock.resume()

      const book = save(lang)
      book.profile.recipes = recipes.map((_, i) => i)
      await load(book)
      await tap('codex'); await tap('tab', 5)
      await page.locator('.recipe-grid').waitFor()
      assert.equal(await page.locator('.recipe-grid .discovered').count(), 12)
      await fonts()
      shots[3] = await capture()

      await load(save(lang), true)
      await page.locator('.rank-home-badge').waitFor()
      await tap('daily'); await tap('rankDaily')
      await page.locator('.rank-own').waitFor()
      assert.equal(await page.locator('.rank-medal').count(), 3)
      await fonts()
      shots[4] = await capture()

      const friend = save(lang), result = newRun(86, 'smith')
      result.phase = 'lost'
      result.steps = 0
      result.round = 3
      result.endReason = 'steps'
      result.score = 8866
      result.deal!.scores = { 0: 1268, 1: 2689, 2: 6971, 3: 8866 }
      result.total = 19794
      result.opponent = encodeChallenge({ ...fromResult(result, storeWords[lang].friend, 0),
        scores: { 0: 1164, 1: 3510, 2: 5506, 3: 5607 }, total: 15787 })
      friend.run = result
      await load(friend)
      await tap('resume')
      await page.locator('.duel-verdict').waitFor()
      assert.equal(await page.locator('.duel-bars li').count(), 4)
      await fonts()
      shots[5] = await capture()

      const target = lang === 'en' ? folder + '/en' : folder
      const files = []
      for (const [i, source] of shots.entries()) {
        const file = target + '/' + names[i] + '.png'
        const drawing = await page.evaluate(storeArtwork, {
          source, title: storeWords[lang].headlines[i], accent: accents[i],
          tilt: [0.016, -.016, 0.015, 0, 0, 0][i],
        })
        await output.locator('img').evaluate(async (img: HTMLImageElement, drawing) => {
          img.src = 'data:image/png;base64,' + drawing
          await img.decode()
        }, drawing)
        const png = await output.screenshot({ path: file })
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920])
        assert.equal(png[25], 2, 'Play screenshots require opaque RGB PNGs')
        files.push(file)
      }
      const feature = target + '/feature.jpg'
      write(feature, await page.evaluate(storeArtwork, { source: dataUrl(folder + '/icon.png'),
        title: storeWords[lang].title, tagline: storeWords[lang].tagline, accent: '#365656' }))
      overview.push([feature, ...files].map(dataUrl))
      console.log('Exported six framed posters and feature graphic', lang)
    }
    write(proofs + '/r24b-play-overview.png', await page.evaluate(storeOverview, overview))

    await page.setViewportSize({ width: 360, height: 640 })
    const brewing = save('zh')
    brewing.run = setupBattle()
    await load(brewing); await tap('resume'); await view('play')
    await page.locator('.round-banner').waitFor({ state: 'detached' })
    const paths = page.locator('.inventory .fusion-links')
    await paths.waitFor()
    const before = await page.locator('#board').boundingBox()
    assert.deepEqual(await paths.evaluate(el => {
      const line = getComputedStyle(el.querySelector('.brewing')!)
      const light = getComputedStyle(el.querySelector('.brew-light')!)
      return [line.strokeWidth, light.animationName]
    }), ['3px', 'brew-drift'])
    await paths.evaluate((el: SVGElement) => { el.style.display = 'none' })
    assert.deepEqual(await page.locator('#board').boundingBox(), before)
    await paths.evaluate((el: SVGElement) => { el.style.display = '' })
    await fonts()
    await page.screenshot({ path: proofs + '/r24b-brewing-360.png', scale: 'css' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await paths.locator('.brew-light').evaluate(el => getComputedStyle(el).animationName), 'none')
    brew(brewing.run!)
    await load(brewing); await tap('resume'); await view('play')
    await page.locator('.round-banner').waitFor({ state: 'detached' })
    await page.locator('.inventory .fusion-links .brewed').waitFor()
    assert.equal(await page.locator('.inventory .brew-light').count(), 0)
    assert.deepEqual(await page.locator('#board').boundingBox(), before)
    await fonts()
    await page.screenshot({ path: proofs + '/r24b-brewed-360.png', scale: 'css' })

    await page.setViewportSize({ width: 390, height: 844 })
    for (const lang of ['zh', 'en']) {
      await page.goto('about:blank')
      const scripts: string[] = []
      const check = (request: Request) => { if (request.resourceType() === 'script') scripts.push(request.url()) }
      page.on('request', check)
      const response = await page.goto(url + '/privacy#' + lang, { waitUntil: 'domcontentloaded' })
      assert.equal(response?.status(), 200)
      assert.equal(await page.locator('#' + lang + ' section:has(h2):has(ul)').count(), 6)
      await fonts()
      await page.screenshot({ path: proofs + '/r24b-privacy-' + lang + '.png', scale: 'css' })
      assert.deepEqual(scripts, [])
      page.off('request', check)
    }
    assert.deepEqual(errors, [])
    console.log({ initialGzip, playScreens: 12, featureGraphics: 2, privacyScripts: 0 })
  } finally { await context.close() }
} finally {
  await Promise.all([rank.close(), new Promise<void>(done => {
    server.close(() => done())
    server.closeAllConnections()
  })])
}
