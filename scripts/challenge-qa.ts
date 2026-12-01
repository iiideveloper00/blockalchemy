import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Page } from 'playwright-core'
import { bestMove } from '../src/core/ai'
import { weekly } from '../src/core/calendar'
import { challengeUrl, decodeChallenge, encodeChallenge, verifyTrial } from '../src/core/challenge'
import { advance, chooseNode, evaluate, legal, newRun, place, visible } from '../src/core/game'
import { RULES_VERSION, type Run } from '../src/core/model'
import { fresh, poolFor, type Save } from '../src/core/profile'
import { form } from '../src/core/shapes'
import { trialCatalog } from '../src/core/trialCatalog'
import { replayTrial } from '../src/core/modes'
import { gameUrl } from '../src/core/links'
import { localBrowser } from './mode-browser'
import { auditServer } from './audit-server'

const day = '2026-12-02'
const account = fresh(day)
account.profile.tutorial = true
account.profile.preferredHero = 1
account.profile.stats.runs = 5
account.profile.achievements = [6, 17]
account.profile.sky.frame = 3
account.profile.settings.speed = 4
type Move = { index: number; x: number; y: number }
function moves(r: Run) {
  const result: Move[] = []
  for (const [index, tile] of r.tray.entries()) if (tile && visible(r, index))
    for (let i = 0; i < 64; i++) if (legal(r, tile, i % 8, i >> 3)) result.push({ index, x: i % 8, y: i >> 3 })
  return result
}
const points = (r: Run, m: Move) => evaluate(r, r.tray[m.index]!, m.x, m.y).score
// Find two legal finishing placements of the same tile. Both profiles then visit the same shops
// and keeper with the same deals, while the real settlement must award different scores.
function scenario() {
  for (let seed = 1; seed < 5000; seed++) {
    const r = newRun(seed, 'smith', 0, '', poolFor(account.profile), false, weekly(day))
    const small = r.route.rows[0].indexOf('small'), shop = r.route.rows[1].indexOf('shop')
    if (shop < 0 || Math.abs(shop - small) > 1) continue
    chooseNode(r, small)
    r.phase = 'play'
    const first: Move[] = []
    while (r.phase === 'play') {
      const best = bestMove(r)
      if (!best) break
      const clears = moves(r).map(m => ({ m, points: points(r, m) })).filter(x => r.score + x.points >= r.target && x.points < 1.5 * r.target)
      const low = clears.find(a => clears.some(b => b.m.index === a.m.index && b.points > a.points))
      if (low) {
        const high = clears.find(b => b.m.index === low.m.index && b.points > low.points)!
        place(r, low.m.index, low.m.x, low.m.y)
        assert.equal(r.phase, 'shop')
        advance(r); chooseNode(r, shop); advance(r); chooseNode(r, 0)
        r.phase = 'play'
        const boss: Move[] = []
        while (r.phase === 'play') {
          const results = moves(r)
          if (!results.length) break
          const m = results.find(m => points(r, m) < 15) ?? results[0]
          boss.push(m); place(r, m.index, m.x, m.y)
        }
        if ((r.phase as string) === 'lost') return { seed, small, shop, first, low: low.m, high: high.m, boss }
        break
      }
      first.push(best)
      place(r, best.index, best.x, best.y)
    }
  }
  throw Error('No test game found')
}
const plan = scenario()
console.log('Selected adventure', plan.seed, 'with', plan.first.length + 1, 'opening moves and', plan.boss.length, 'keeper moves')
const button = (p: Page, act: string, n?: number) => p.locator('[data-act="' + act + '"]' + (n === undefined ? '' : '[data-n="' + n + '"]')).last()
const tap = (p: Page, act: string, n?: number) => button(p, act, n).click({ timeout: 6000 })
const read = (p: Page) => p.evaluate((): Save => JSON.parse(localStorage.getItem('blockalchemy.save')!))
const shot = (p: Page, name: string) => p.screenshot({ path: 'docs/screenshots/r12-' + name + '.png' })
async function drag(p: Page, m: Move, w: number, h: number, width = 8) {
  const tile = await p.locator('[data-tile="' + m.index + '"]').boundingBox(), box = await p.locator('#board').boundingBox()
  assert(tile && box)
  const cell = box.width / width
  await p.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2)
  await p.mouse.down()
  await p.mouse.move(box.x + (m.x + w / 2) * cell, box.y + (m.y + h + 1.5) * cell, { steps: 3 })
  await p.mouse.up()
}
async function settle(p: Page) {
  await p.waitForFunction(() => !document.querySelector('.cinema,#equation.visible'))
  const ok = p.getByRole('button', { name: '知道了' })
  if (await ok.isVisible()) await ok.click()
}
async function travel(p: Page, col: number) {
  await tap(p, 'focusNode', col)
  if (await button(p, 'travel').isVisible()) await tap(p, 'travel')
}
async function play(p: Page, second: boolean) {
  const trace: unknown[] = []
  async function drop(m: Move, over = false) {
    const r = (await read(p)).run!
    const tile = r.tray[m.index]!
    trace.push({ round: r.round, turn: r.turn, tray: r.tray, deck: r.deck, order: r.order, boss: r.boss })
    const shape = form(tile, r.boss === 'mirror')
    await drag(p, m, shape.w, shape.h)
    await p.waitForFunction(n => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements === n, r.placements + 1)
    if (over) {
      await p.waitForFunction(() => {
        const badge = document.querySelector('.duel-pass')
        return badge && +getComputedStyle(badge).opacity > .96
      })
      await shot(p, 'surpassed')
    }
    await settle(p)
  }
  for (const m of plan.first) await drop(m)
  await drop(second ? plan.high : plan.low, second)
  await tap(p, 'continueClear')
  await settle(p)
  trace.push((await read(p)).run!.shop)
  await tap(p, 'reroll')
  trace.push((await read(p)).run!.shop)
  await tap(p, 'next')
  await travel(p, plan.shop)
  await settle(p)
  trace.push((await read(p)).run!.shop)
  await tap(p, 'next')
  await travel(p, 0)
  await settle(p)
  await tap(p, 'enter')
  await settle(p)
  for (const m of plan.boss) await drop(m)
  await p.locator('.v-end').waitFor()
  assert.equal((await read(p)).run!.phase, 'lost')
  return trace
}
async function issue(p: Page, name: string) {
  await tap(p, 'challenge')
  await p.locator('#duel-name').fill(name)
  await tap(p, 'createDuel')
  await p.locator('.duel-print img').waitFor()
  const url = await p.locator('.duel-link').inputValue()
  assert(url.startsWith(gameUrl + '/#c='))
  return url
}
async function finishTrial(p: Page) {
  const trial = trialCatalog[0]
  for (const [i, cell] of trial.solution.entries()) {
    const before = replayTrial(trial, trial.solution.slice(0, i)), shape = form(before.tray[0]!)
    await drag(p, { index: 0, x: cell % 8, y: cell >> 3 }, shape.w, shape.h)
    await p.waitForFunction(n => JSON.parse(localStorage.getItem('blockalchemy.save')!).modes.trial.moves.length === n, i + 1)
    await p.waitForTimeout(350)
  }
}
async function dailyLetter(p: Page, origin: string) {
  await p.goto(origin)
  const replacing = !!(await read(p)).run
  await tap(p, 'daily')
  if (replacing) await tap(p, 'replace')
  await p.locator('.v-route').waitFor()
  const map = (await read(p)).run!
  await travel(p, map.route.rows[0].indexOf('small'))
  await p.locator('.v-play').waitFor()
  const opening = (await read(p)).run!
  assert.equal(opening.daily, day)
  for (let n = 0; n < 30; n++) {
    const r = (await read(p)).run!
    if (r.phase === 'lost') return { url: await issue(p, '星泉'), opening }
    assert.equal(r.phase, 'play')
    const options = moves(r)
    if (!options.length) {
      await tap(p, 'blocked'); await tap(p, 'giveUp')
      continue
    }
    const m = options.reduce((a,b) => points(r,b) < points(r,a) ? b : a)
    const tile = form(r.tray[m.index]!, r.boss === 'mirror')
    await drag(p, m, tile.w, tile.h)
    await p.waitForFunction(n => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements === n, r.placements + 1)
    await settle(p)
  }
  throw Error('Daily game did not finish')
}
function initialGzip() {
  const html = readFileSync('dist/index.html', 'utf8')
  const assets = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(m => m[1]))
  assert(assets.size)
  return [...assets].reduce((n, f) => n + gzipSync(readFileSync('dist/' + f)).length, 0)
}
const port = 4422
const server = await auditServer(false, port)
try {
  const a = await localBrowser(1, port)
  try {
    const b = await localBrowser(2, port)
    try {
      const errors: string[] = []
      for (const { page, url } of [a, b]) {
        page.setDefaultTimeout(12000)
        page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
        await page.clock.setFixedTime(new Date(day + 'T10:00:00+08:00'))
        // Open the exact copied URL. Redirect the release host to this unshipped local build.
        await page.route(gameUrl + '/**', route => route.fulfill({ status: 302, headers: { location: url + '/' } }))
      }
      await a.page.addInitScript(({ seed, save }) => {
        if (!sessionStorage.getItem('r12-account')) {
          localStorage.setItem('blockalchemy.save', JSON.stringify(save))
          sessionStorage.setItem('r12-account', '1')
        }
        const getRandom = crypto.getRandomValues.bind(crypto)
        Object.defineProperty(crypto, 'getRandomValues', { value(array: Uint32Array) {
          if (array instanceof Uint32Array && array.length === 1) { array[0] = seed; return array }
          return getRandom(array)
        } })
      }, { seed: plan.seed, save: account })
      await a.page.bringToFront(); await a.page.goto(a.url)
      await tap(a.page, 'new'); await tap(a.page, 'start'); await travel(a.page, plan.small)
      const opening = (await read(a.page)).run!
      const traces = await play(a.page, false)
      const link = await issue(a.page, '星泉')
      await shot(a.page, 'challenge-card')
      const card = await a.page.locator('.duel-print img').evaluate(async img => {
        const blob = await (await fetch((img as HTMLImageElement).src)).blob()
        return Array.from(new Uint8Array(await blob.arrayBuffer()))
      })
      writeFileSync('docs/screenshots/r12-card.png', Buffer.from(card))
      writeFileSync('.qa/r12-url.txt', link)
      await tap(a.page, 'film')
      if (await button(a.page, 'recordFilm').first().isVisible()) await tap(a.page, 'recordFilm', 0)
      const movie = a.page.locator('.film-print')
      await movie.waitFor({ timeout: 20000 })
      const frame = await movie.evaluate(async node => {
        const video = node as HTMLVideoElement
        await new Promise<void>(done => { video.addEventListener('seeked', () => done(), { once: true }); video.currentTime = 1 })
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth; canvas.height = video.videoHeight
        canvas.getContext('2d')!.drawImage(video, 0, 0)
        return canvas.toDataURL('image/png').split(',')[1]
      })
      writeFileSync('.qa/r12-film-frame.png', Buffer.from(frame, 'base64'))
      console.log('A issued the link', link.length)
      const packet = decodeChallenge(new URL(link).hash.slice(3))
      assert.equal(packet.seed, plan.seed)
      assert.deepEqual(packet.scores, (await read(a.page)).run!.deal!.scores)
      await b.page.bringToFront(); await b.page.goto(link)
      await b.page.locator('.v-letter').waitFor()
      assert.equal((await read(b.page)).profile.tutorial, false)
      await b.page.reload()
      await b.page.locator('.v-letter h1', { hasText: '星泉' }).waitFor()
      await shot(b.page, 'letter')
      await tap(b.page, 'acceptDuel')
      assert.match(await b.page.locator('.gamebar').innerText(), /1 \/ 1/)
      await b.page.locator('[data-tile="0"]').tap()
      const lessonBoard = (await b.page.locator('#board').boundingBox())!
      const lessonX = lessonBoard.x + 6.5 * lessonBoard.width / 8, lessonY = lessonBoard.y + 5.5 * lessonBoard.height / 8
      await b.page.touchscreen.tap(lessonX, lessonY); await b.page.touchscreen.tap(lessonX, lessonY)
      await b.page.locator('.v-play').waitFor()
      const other = (await read(b.page)).run!
      const { opponent, ...rest } = other
      assert.equal(opponent, new URL(link).hash.slice(3))
      assert.deepEqual(rest, opening)
      await b.page.locator('.round-banner').waitFor({ state: 'detached' })
      await shot(b.page, 'ghost-hud')
      await b.page.reload(); await tap(b.page, 'resume')
      assert.deepEqual(await play(b.page, true), traces)
      console.log('B reproduced all deal, shop and keeper snapshots')
      const result = (await read(b.page)).run!
      assert(result.total > packet.total)
      assert.equal(await b.page.locator('.duel-verdict h1').innerText(), '勝利')
      assert.deepEqual(await b.page.locator('.duel-pair strong').allTextContents(), [result.total, packet.total].map(n => n.toLocaleString('zh-TW')))
      await b.page.waitForFunction(() => !document.querySelector('#milestone')?.textContent)
      await shot(b.page, 'duel')
      const reply = await issue(b.page, '霜玉')
      await a.page.bringToFront(); await a.page.goto(reply)
      await a.page.locator('.v-letter h1', { hasText: '霜玉' }).waitFor()
      await tap(a.page, 'home')
      await a.page.locator('.unread-dot').waitFor()
      await tap(a.page, 'opponents')
      assert.equal(await a.page.locator('.duel-row').count(), 2)
      assert.match(await a.page.locator('.duel-row').last().innerText(), /惜敗/)
      await shot(a.page, 'history')
      const broken = new URL(link).hash.slice(3)
      for (const [token, expected] of [
        [broken.slice(0, -3), '挑戰連結不完整'],
        [broken.slice(0, 8) + (broken[8] === 'A' ? 'B' : 'A') + broken.slice(9), '挑戰書的檢查碼不符'],
        [encodeChallenge({ ...packet, version: RULES_VERSION + 1 }), '不計勝負'],
      ]) {
        await b.page.goto(challengeUrl(token))
        await b.page.locator('.v-letter', { hasText: expected }).waitFor()
      }
      await tap(b.page, 'acceptDuel'); await b.page.locator('.ghost-caption', { hasText: '不計勝負' }).waitFor()
      // Issue a trial letter from a real completed puzzle. Verify its embedded move witness on the other device.
      await a.page.goto(a.url); await tap(a.page, 'trials'); await tap(a.page, 'openTrial', 0)
      const trial = trialCatalog[0]
      await finishTrial(a.page)
      const trialLink = await issue(a.page, '星泉')
      const puzzle = decodeChallenge(new URL(trialLink).hash.slice(3))
      assert(verifyTrial(puzzle, trial))
      await b.page.goto(trialLink); await tap(b.page,'acceptDuel'); await b.page.locator('.v-trial .ghost-pin').waitFor()
      await finishTrial(b.page)
      assert.equal(await b.page.locator('.duel-verdict h1').innerText(), '平手')
      await b.page.setViewportSize({ width: 360, height: 640 })
      await b.page.goto(challengeUrl(encodeChallenge({ ...puzzle, version: 0 })))
      await tap(b.page, 'acceptDuel'); await finishTrial(b.page)
      assert.equal(await b.page.locator('.duel-verdict h1').innerText(), '不計勝負')
      assert.equal(decodeChallenge(new URL(await issue(b.page, '霜玉')).hash.slice(3)).version, 0)
      const tampered = encodeChallenge({ ...puzzle, total: puzzle.total + 1, scores: { 0: puzzle.total + 1 } })
      await b.page.goto(challengeUrl(tampered)); await b.page.locator('.link-error', { hasText: '回放與挑戰成績不符' }).waitFor()
      await a.page.bringToFront()
      const daily = await dailyLetter(a.page, a.url)
      await b.page.bringToFront()
      await b.page.clock.setFixedTime(new Date('2026-12-20T20:00:00+08:00'))
      await b.page.goto(daily.url); await tap(b.page, 'acceptDuel')
      await b.page.locator('.v-play .ghost-caption').waitFor()
      const { opponent: dailyOpponent, ...dailyOpening } = (await read(b.page)).run!
      assert.equal(dailyOpponent, new URL(daily.url).hash.slice(3))
      assert.deepEqual(dailyOpening, daily.opening)
      const gzip = initialGzip()
      assert(gzip <= 70000); assert.deepEqual(errors, [])
      console.log(JSON.stringify({ seed: plan.seed, placements: result.placements, shops: 3, keeper: result.boss,
        scores: [packet.scores, result.deal!.scores], totals: [packet.total, result.total],
        urlLengths: [link.length, reply.length, trialLink.length, daily.url.length], initialJsGzip: gzip, errors }))
    } catch (error) {
      for (const [name, p] of [['a', a.page], ['b', b.page]] as const) {
        console.log(name, p.url(), await p.locator('#screen').getAttribute('class'), await p.locator('#overlay').innerText(), await p.locator('#toast').innerText())
        await p.screenshot({ path: '.qa/r12-failure-' + name + '.png' })
      }
      throw error
    } finally { await b.context.close() }
  } finally { await a.context.close() }
} finally { server.close() }
