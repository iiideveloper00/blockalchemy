import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { bestMove } from '../src/core/ai'
import { decodeChallenge } from '../src/core/challenge'
import { advance, chooseNode, nearestPlacement, newRun, place } from '../src/core/game'
import { boardExpiry, verifyRank } from '../src/core/leaderboardReplay'
import { alchemists, fuseLength, type Run } from '../src/core/model'
import { RankOp, RANK_VERSION } from '../src/core/ranking'
import { fresh, type Save } from '../src/core/profile'
import { form } from '../src/core/shapes'
import { nodeKind, ordinary } from '../src/core/route'
import { auditServer } from './audit-server'
import { inspectLayout } from './audit-layout'
import { buildRankFixture } from './leaderboard-build'
import { legalPlacements, rankPath } from './leaderboard-fixtures'
import { localLeaderboard } from './leaderboard-server'
import { localBrowser } from './mode-browser'

const day = '2026-12-02', week = '2026-11-30', port = 4542
const date = new Date(day + 'T07:00:00Z')
const enabledDist = '.qa/r22b-browser/enabled/dist', disabledDist = '.qa/r22b-browser/disabled/dist'
await buildRankFixture(enabledDist, true)
await buildRankFixture(disabledDist, false)
const fake = await localLeaderboard(0, true, () => +date)
const server = await auditServer(false, port, enabledDist, fake.url)
const disabledServer = await auditServer(false, port + 1, disabledDist)
const path = 'docs/screenshots'
const proofPrefix = path + '/r24b-rank-'
mkdirSync(path, { recursive: true })
const stateKey = 'blockalchemy-rank'
const checkedKinds = new Set(['overflow', 'truncation', 'small', 'overlap'])
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port)
  try {
    const errors: string[] = [], expected503: string[] = [], layouts: string[] = [], disabledRequests: string[] = []
    const disabledUrl = 'http://127.0.0.1:' + (port + 1)
    const storage = await context.newCDPSession(page)
    try {
      await storage.send('Storage.clearDataForOrigin', {
        origin: disabledUrl, storageTypes: 'local_storage,service_workers,cache_storage',
      })
    } finally { await storage.detach() }
    let posts = 0
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', message => {
      if (message.type() !== 'error') return
      if (message.location().url.startsWith(url + '/api/leaderboard?') && message.text().includes('503')) expected503.push(message.text())
      else errors.push(message.text())
    })
    context.on('request', request => {
      const target = new URL(request.url())
      if (target.origin === disabledUrl &&
          (target.pathname.startsWith('/api/') || /\/assets\/leaderboard-[^/]+\.(?:js|css)$/.test(target.pathname)))
        disabledRequests.push(target.pathname)
      if (target.pathname === '/api/leaderboard' && request.method() === 'POST') posts++
    })
    await page.clock.setFixedTime(date)
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      if (!location.hash.startsWith('#save=')) return
      const input = JSON.parse(decodeURIComponent(location.hash.slice(6)))
      localStorage.setItem('blockalchemy.save', JSON.stringify(input.save))
      if (input.rank) localStorage.setItem('blockalchemy-rank', input.rank)
      else localStorage.removeItem('blockalchemy-rank')
      history.replaceState(null, '', location.pathname)
    })
    page.setDefaultTimeout(12_000)
    page.setDefaultNavigationTimeout(40_000)
    const tap = (act: string, n?: number) =>
      page.locator(`[data-act="${act}"]${n === undefined ? '' : `[data-n="${n}"]`}`).last().tap()
    const view = (name: string) => page.locator('.v-' + name).waitFor()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const rankStorage = () => page.evaluate(key => localStorage.getItem(key), stateKey)
    const shot = async (name: 'home-badge' | 'disabled-home') => {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      await page.waitForFunction(() => !document.querySelector('#milestone')?.textContent)
      await page.screenshot({ path: proofPrefix + name + '.png' })
    }
    async function audit(id: string) {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const plate = await page.screenshot({
        style: '#app { --title-fill: none } #screen *, #overlay * { -webkit-text-fill-color: transparent !important; -webkit-text-stroke: 0 !important; text-shadow:none !important }',
      })
      const findings = (await page.evaluate(inspectLayout, plate.toString('base64'))).filter(f => checkedKinds.has(f.kind))
      assert.deepEqual(findings, [], id)
      layouts.push(id)
    }
    function profile(lang: 'zh' | 'en' = 'zh', reducedMotion = true) {
      const save = fresh(day)
      save.profile.tutorial = true
      save.profile.heroes.push(8, 9)
      save.profile.tips = ['hud', 'potion', 'shop', 'route', 'boss']
      Object.assign(save.profile.settings, { language: lang, sound: 0, music: 0, speed: 4, reducedMotion })
      return save
    }
    const load = async (save = profile(), rank: string | null = null, origin = url) => {
      await page.goto('about:blank')
      await page.goto(origin + '/#save=' + encodeURIComponent(JSON.stringify({ save, rank })), { waitUntil: 'domcontentloaded' })
      await view('home')
    }
    async function playDaily() {
      await tap('daily')
      const play = page.locator('[data-act="rankDailyPlay"]')
      await play.or(page.locator('.v-route')).first().waitFor()
      if (await play.count()) await tap('rankDailyPlay')
      await view('route')
    }
    async function enter(run: Run) {
      const depth = run.route.path.length, col = rankPath(run)
      const kind = run.route.rows[depth][col]
      await tap('focusNode', col)
      if (!ordinary(kind)) await tap('travel', col)
      if (!ordinary(kind) && kind !== 'boss' && kind !== 'elite') return
      if (await page.locator('.v-intro').count()) await tap('enter')
      await view('play')
      await page.locator('.round-banner').waitFor({ state: 'detached' })
    }
    async function drop(run: Run, move: { index: number; x: number; y: number }, during?: () => Promise<void>) {
      await page.waitForTimeout(220)
      const canvas = page.locator('#board')
      const tile = run.tray[move.index]!
      const button = page.locator(`[data-tile="${move.index}"]`)
      const box = (await canvas.boundingBox())!, shape = form(tile, run.boss === 'mirror')
      const anchor = shape.cells.find(([dx, dy]) => {
        const p = nearestPlacement(run, tile, move.x + dx, move.y + dy)
        return p?.x === move.x && p.y === move.y
      })
      await canvas.evaluate(el => el.setAttribute('data-qa-turn', ''))
      if (anchor) {
        await button.tap()
        const x = box.x + (move.x + anchor[0] + .5) * box.width / 8
        const y = box.y + (move.y + anchor[1] + .5) * box.height / 8
        await page.touchscreen.tap(x, y)
        await page.touchscreen.tap(x, y)
      } else {
        const from = (await button.boundingBox())!
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
        await page.mouse.down()
        await page.mouse.move(box.x + (move.x + shape.w / 2) * box.width / 8,
          box.y + (move.y + 1.5 + shape.h) * box.height / 8)
        await page.mouse.up()
      }
      const played = (await read()).run!
      assert.equal(played.placements, run.placements + 1, 'browser committed placement')
      assert.deepEqual(played.last?.drop, shape.cells.map(([x, y]) => 8 * (move.y + y) + move.x + x))
      await during?.()
      await page.locator('#board[data-qa-turn]').waitFor({ state: 'detached' })
      return played
    }
    async function finishGame() {
      for (let step = 0; step < 140; step++) {
        const run = (await read()).run!
        if (await page.locator('.v-clear').count()) await tap('continueClear')
        else if (run.phase === 'route') await enter(run)
        else if (run.phase === 'shop') await tap('next')
        else if (run.phase === 'camp') {
          await tap('campEtch')
          await tap('etchTarget', run.deck.find(p => p.enchant !== run.route.enchant)!.id)
        } else if (run.phase === 'reward') {
          if (nodeKind(run) === 'chest') await tap('gift', -1)
          else { await tap('inspectGift', run.route.gifts[0]); await tap('gift', run.route.gifts[0]) }
        } else if (run.phase === 'event') {
          if (run.route.outcome === undefined) await tap('bargain', 1)
          else await tap('next')
        }
        else if (run.phase === 'play') {
          const move = legalPlacements(run)[0]
          if (move) await drop(run, move)
          else { await tap('blocked'); await tap('giveUp') }
        } else if (run.phase === 'lost' || run.phase === 'won') {
          await view('end')
          return run
        } else throw Error('Unexpected phase ' + run.phase)
      }
      throw Error('QA match exceeded move limit')
    }
    const rankShown = () => page.locator('.rank-number').waitFor()
    const own = () => page.locator('.rank-own').waitFor()
    const requestFinished = (status: number, method: 'GET' | 'POST') =>
      page.waitForResponse(r => r.url().includes('/api/leaderboard') && r.status() === status && r.request().method() === method)
    const seedPeers = async () => {
      for (let n = 1; n <= 7; n++) fake.seed(RANK_VERSION + ':daily:' + day, randomUUID(),
        { score: n - 1, hero: n, name: n * 7 }, boardExpiry('daily', day))
    }
    await seedPeers()
    await load()
    // Warm the release worker before starting the timed input and offline cases.
    // Registering the same URL is idempotent with the game's deferred registration.
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js').then(() => undefined))
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 40_000 })
    const dailyCard = page.locator('.daily-card')
    const badge = dailyCard.locator('.rank-home-badge')
    const initialCard = (await dailyCard.boundingBox())!
    assert.equal(await badge.count(), 0, 'lazy on first home')
    const firstGet = requestFinished(200, 'GET')
    await tap('daily')
    await firstGet
    await view('route')
    const result = await finishGame()
    await rankShown()
    const firstRank = await page.locator('.rank-number').textContent()
    const identity = (await rankStorage())!
    await tap('rankDaily')
    await own()
    assert.equal(await page.locator('.rank-own .rank-score').textContent(), String(result.total))
    await tap('rankMe')
    assert.equal(await page.locator('.rank-own').evaluate(el => el === document.activeElement), true)
    const beforeName = await page.locator('.rank-identity span').textContent()
    const shuffle = requestFinished(200, 'POST')
    await tap('rankShuffle')
    await shuffle
    assert.notEqual(await page.locator('.rank-identity span').textContent(), beforeName)
    await tap('back')
    await tap('finish')
    await badge.waitFor()
    await shot('home-badge')
    assert.equal(await badge.textContent(), firstRank)
    const rankedCard = (await dailyCard.boundingBox())!
    const corner = (await badge.boundingBox())!
    assert.equal(rankedCard.width, initialCard.width)
    assert.equal(await page.locator('.studio-launch button').count(), 4)
    assert(corner.x + corner.width <= rankedCard.x + rankedCard.width && corner.x > rankedCard.x + rankedCard.width / 2)
    assert(corner.y >= rankedCard.y && corner.y - rankedCard.y < 8)
    await tap('daily')
    await tap('rankDaily')
    await own()
    await tap('back')
    await view('home')

    // Finish a new run while the browser is genuinely offline and reconnect once.
    await load(profile(), identity)
    await badge.waitFor()
    await playDaily()
    await enter((await read()).run!)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 40_000 })
    const beforeOffline = posts
    await context.setOffline(true)
    const offline = await finishGame()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').queue?.length === 1, stateKey)
    assert.equal(posts, beforeOffline)
    assert.equal(await page.locator('.rank-result').count(), 0)
    const retry = requestFinished(200, 'POST')
    await context.setOffline(false)
    const response = await retry
    const retryBody = await response.json()
    await rankShown()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)!).queue.length === 0, stateKey)
    assert.equal(posts - beforeOffline, 1)
    assert.equal(retryBody.mine.score, offline.total)
    const retryToken = response.request().postDataJSON().token as string
    const begin = performance.now()
    assert.equal(verifyRank('daily', day, retryToken)?.score, offline.total)
    const replayMs = +(performance.now() - begin).toFixed(2)
    const cachedUrls = await page.evaluate(async () =>
      (await Promise.all((await caches.keys()).map(key => caches.open(key).then(cache => cache.keys())))).flat().map(r => r.url))
    assert(cachedUrls.length > 0)
    assert(!cachedUrls.some(u => new URL(u).pathname.startsWith('/api/')))
    const savedRank = (await rankStorage())!
    const endSave = await read()
    await tap('finish')
    await tap('weekly')
    await page.locator('[data-act="rankWeekPlay"]').waitFor()
    await tap('rankWeekPlay')
    await view('route')
    const weekly = await finishGame()
    await rankShown()
    assert.equal(weekly.ranking?.key, week)
    for (const id of (await read()).pendingHeroReveals) {
      if ((await read()).profile.heroes.includes(id)) await tap('revealLater')
    }
    await page.locator('#screen[inert]').waitFor({ state: 'detached' })
    await tap('rankWeekly')
    await own()
    await tap('back')
    await context.setOffline(true)
    await tap('retry')
    await view('route')
    const weeklyRetry = (await read()).run!
    assert.equal(weeklyRetry.seed, weekly.seed)
    assert.equal(weeklyRetry.ranking?.key, week)
    assert.equal(await page.locator('[data-act^="rank"]').count(), 0)
    await context.setOffline(false)

    for (const lang of ['zh', 'en'] as const) {
      await page.setViewportSize({ width: 360, height: 640 })
      const snapshot = structuredClone(endSave)
      snapshot.profile.settings.language = lang
      await load(snapshot, savedRank)
      await badge.waitFor()
      await audit(lang + '-home')
      await tap('daily')
      await page.locator('[data-act="rankDailyPlay"]').waitFor()
      await audit(lang + '-daily-entry')
      await tap('close')
      await tap('resume')
      await rankShown()
      await audit(lang + '-result')
      await tap('rankDaily')
      await own()
      await audit(lang + '-daily-board')
      await tap('back')
      await tap('finish')
      await tap('weekly')
      await page.locator('[data-act="rankWeekPlay"]').waitFor()
      await audit(lang + '-weekly-entry')
      await tap('rankWeekly')
      await own()
      await audit(lang + '-weekly-board')
    }

    await page.setViewportSize({ width: 390, height: 844 })
    // A newer server refuses the currently installed ranked wire format.
    const offlineItem = response.request().postDataJSON()
    const updating = JSON.parse(savedRank)
    updating.queue = [offlineItem]
    const upgradeRoute = '**/api/leaderboard'
    const upgrade = async (route: import('playwright-core').Route) => {
      if (route.request().method() !== 'POST') return route.continue()
      await route.fulfill({ status: 409, json: { enabled: true, code: 'rank-update-required', version: RANK_VERSION + 1 } })
    }
    await page.route(upgradeRoute, upgrade)
    await load(profile(), JSON.stringify(updating))
    await page.getByRole('button', { name: '排行需要更新' }).waitFor()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)!).queue.length === 0, stateKey)
    for (const [width, height] of [[390, 844], [360, 640]]) {
      await page.setViewportSize({ width, height })
      const update = page.locator('button.rank-update')
      assert(await update.evaluate(button => {
        const a = button.getBoundingClientRect()
        return [...document.querySelectorAll('button')].filter(other => other !== button && other.getClientRects().length)
          .every(other => {
            const b = other.getBoundingClientRect()
            return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
          })
      }), 'Update button overlaps a control at ' + width + 'px')
      const last = page.locator('.journal-rail button').last()
      await last.waitFor({ state: 'visible' })
      assert(await last.evaluate(button => {
        const b = button.getBoundingClientRect()
        return b.bottom <= innerHeight && button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
      }), 'Bottom control is obscured at ' + width + 'px')
      await page.screenshot({ path: proofPrefix + 'update-' + width + '.png' })
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await page.unroute(upgradeRoute, upgrade)
    const expectedUpgrade = errors.findIndex(error => error.includes('409'))
    if (expectedUpgrade >= 0) errors.splice(expectedUpgrade, 1)

    await load(profile(), savedRank)
    await tap('settings')
    await page.locator('[data-act="rankDelete"]').waitFor()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: proofPrefix + 'settings.png' })
    await tap('rankDelete')
    await page.locator('[data-act="rankDeleteConfirm"]').waitFor()
    await page.screenshot({ path: proofPrefix + 'delete-confirm.png' })
    const deleted = page.waitForResponse(r => r.request().method() === 'DELETE' && r.status() === 200)
    await tap('rankDeleteConfirm')
    await deleted
    const beforeDelete = JSON.parse(savedRank).device
    await page.waitForFunction(device => JSON.parse(localStorage.getItem('blockalchemy-rank')!).device !== device, beforeDelete)
    assert(![...fake.fake.boards.values()].some(board => board.members.has(beforeDelete)))

    fake.setEnabled(false)
    await load()
    const disabled = requestFinished(503, 'GET')
    await tap('daily')
    assert.deepEqual(await (await disabled).json(), { enabled: false })
    await view('route')
    await tap('home')
    await view('home')
    assert.equal(await page.locator('[class*="rank-"], [data-act^="rank"]').count(), 0)
    await tap('weekly')
    assert.equal(await page.locator('[data-act^="rank"]').count(), 0)
    await tap('close')
    await tap('resume')
    await finishGame()
    assert.equal(await page.locator('[data-act^="rank"], .rank-result').count(), 0)

    // Include old local leaderboard data so a disabled build is also quiet after a redeploy.
    const disabledErrorStart = errors.length
    await load(profile(), savedRank, disabledUrl)
    assert.equal(await page.locator('[class*="rank-"], [data-act^="rank"]').count(), 0)
    assert.equal((await dailyCard.boundingBox())!.width, rankedCard.width)
    await shot('disabled-home')
    await playDaily()
    const disabledResult = await finishGame()
    assert.equal(disabledResult.total, result.total)
    assert.equal(disabledResult.ranking, undefined)
    assert.equal(await page.locator('[class*="rank-"], [data-act^="rank"]').count(), 0)
    assert.deepEqual(disabledRequests, [])
    assert.deepEqual(errors.slice(disabledErrorStart), [])

    async function familiar(mood: 'sniff' | 'bristle' | 'kindle', reduced: boolean) {
      const hero = mood === 'sniff' ? 'gardener' : 'sapper'
      for (let seed = 1; seed < 100; seed++) {
        const run = newRun(seed, hero)
        for (let stage = 0; stage < 3; stage++) {
          if (!chooseNode(run, run.route.rows[run.route.path.length].findIndex(k => k === ['small', 'large', 'boss'][stage]))) break
          run.phase = 'play'
          while (run.phase === 'play') {
            const move = bestMove(run)
            if (!move || run.tray[move.index]?.spin !== move.spin) break
            const before = structuredClone(run)
            const hand = place(run, move.index, move.x, move.y)!
            const reacts = mood === 'sniff' ? !!hand.blooms?.length : mood === 'bristle' ? hand.blast !== undefined
              : before.fuse !== fuseLength && run.fuse === fuseLength
            if (reacts && run.phase === 'play') {
              const save = profile('zh', reduced)
              save.profile.preferredHero = alchemists.indexOf(hero)
              save.profile.workshop.familiar = ['sniff', 'bristle', 'kindle'].indexOf(mood)
              save.run = before
              await load(save)
              await tap('resume')
              await view('play')
              await drop(before, move, async () => {
                const reaction = page.locator('.hud-familiar[data-mood="' + mood + '"]')
                const animation = await reaction.locator('.familiar-motion').evaluate(el => getComputedStyle(el).animationName)
                assert.equal(animation, reduced ? 'none' : 'familiar-' + mood)
              })
              return
            }
          }
          if (!advance(run) || run.endless) break
        }
      }
      throw Error('No suitable opening for ' + mood)
    }
    for (const mood of ['sniff', 'bristle', 'kindle'] as const) {
      await familiar(mood, false)
      await familiar(mood, true)
    }
    assert.deepEqual(errors, [])
    const pace = offlineItem.gaps as number[]
    const actions = decodeChallenge(retryToken).actions!
    const sorted = pace.filter((_, i) => actions[i] % 16 === RankOp.Place).sort((a, b) => a - b)
    const report = {
      paceSample: { steps: pace.length, placements: sorted.length, totalMs: 100 * pace.reduce((sum, gap) => sum + gap, 0),
        placementMedianMs: 50 * (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) },
      dailyScore: result.total, weeklyScore: weekly.total, firstRank, offlineScore: offline.total,
      offlineRetries: 1, replayMs, layouts, findings: 0, appConsoleErrors: errors.length,
      runtimeFallback503: expected503.length, cachedFiles: cachedUrls.length, cachedApi: 0,
      disabledApiRequests: 0, disabledRankAssets: 0, disabledErrors: 0, dailyCardWidth: rankedCard.width,
    }
    writeFileSync('docs/audit/r24b-leaderboard.json', JSON.stringify(report, null, 2) + '\n')
    console.log(report)
  } finally { await context.close() }
} finally {
  await Promise.all([fake.close(), ...[server, disabledServer].map(s => new Promise<void>(done => s.close(() => done())))])
}
