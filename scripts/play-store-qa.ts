import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { bestMove } from '../src/core/ai'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { brew, recipes } from '../src/core/fusion'
import { chooseNode, evaluate, newRun, place } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { form } from '../src/core/shapes'
import { grant, rollShop } from '../src/core/shop'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const files = ['01-board', '02-catalyst', '03-fusion', '04-recipes', '05-daily', '06-friends']
const folder = 'docs/store/play'
const day = '2026-12-02'
const port = 4546
mkdirSync(folder, { recursive: true })
mkdirSync('public/screenshots', { recursive: true })
mkdirSync('docs/screenshots', { recursive: true })
execFileSync(process.execPath, ['scripts/icons.mjs', '--play'])
const server = await auditServer(false, port)
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port, 3)
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.setDefaultTimeout(12000)
    page.setDefaultNavigationTimeout(30000)
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.clock.setFixedTime(new Date(day + 'T12:00:00+08:00'))
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      if (location.hash.startsWith('#save=')) {
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', '/')
      }
    })
    const tap = (act: string, n?: number) => page.locator('[data-act="' + act + '"]' +
      (n === undefined ? '' : '[data-n="' + n + '"]')).last().tap()
    const view = (name: string) => page.locator('.v-' + name).waitFor()
    const fonts = () => page.evaluate(async () => {
      await document.fonts.ready
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    })
    function save() {
      const s = fresh(day)
      s.profile.tutorial = true
      s.profile.tips = ['shop', 'hud', 'route', 'boss', 'potion']
      Object.assign(s.profile.settings, { speed: 4, music: 0, sound: 0, reducedMotion: true })
      return s
    }
    async function load(s: Save) {
      await page.goto('about:blank')
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)), { waitUntil: 'domcontentloaded' })
      await view('home')
    }
    await page.setViewportSize({ width: 390, height: 690 })
    const capture = async (index: number) => {
      await fonts()
      const png = await page.screenshot({ path: folder + '/' + files[index] + '.png' })
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1170, 2070])
    }

    const playing = save(), run = newRun(86, 'smith')
    assert(chooseNode(run, run.route.rows[0].indexOf('small')))
    run.phase = 'play'
    while (run.turn < 9) {
      const move = bestMove(run)!
      assert(place(run, move.index, move.x, move.y))
    }
    playing.run = run
    const next = bestMove(run)!, tile = run.tray[next.index]!, hand = evaluate(run, tile, next.x, next.y)
    assert.equal(hand.lines.length, 2)
    // Match the R23 budget: the entry and the HTML's static modulepreloads.
    const html = readFileSync('dist/index.html', 'utf8')
    const initial = new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(([, path]) => path))
    assert(initial.size > 0)
    const initialGzip = [...initial].reduce((sum, file) => sum + gzipSync(readFileSync('dist' + file)).length, 0)
    assert(initialGzip <= 70000, 'Initial JS gzip: ' + initialGzip + ' (' + [...initial].join(', ') + ')')
    await load(playing)
    await tap('resume')
    await view('play')
    const box = (await page.locator('#board').boundingBox())!
    const tray = (await page.locator('[data-tile="' + next.index + '"]').boundingBox())!
    const shape = form(tile), cell = box.width / 8
    await page.mouse.move(tray.x + tray.width / 2, tray.y + tray.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + (next.x + shape.w / 2) * cell, box.y + (next.y + shape.h + 1.5) * cell, { steps: 4 })
    await page.locator('#estimate').filter({ hasText: String(hand.score) }).waitFor()
    await capture(0)
    await page.mouse.up()
    await tap('continueClear')
    await view('shop')
    const completed = await page.evaluate(() => (JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save).run!)
    await tap('relic', 0)
    await page.getByRole('dialog').waitFor()
    await capture(1)

    const forging = save()
    const shop = newRun(31, 'smith')
    shop.phase = 'shop'
    shop.gold = 20
    shop.relics.push(grant(19))
    rollShop(shop, true)
    brew(shop)
    forging.run = shop
    await load(forging)
    await tap('resume')
    await tap('fuse', 0)
    await page.locator('dialog.fusion-scene.still').waitFor()
    await capture(2)

    const book = save()
    book.profile.recipes = recipes.map((_, i) => i)
    await load(book)
    await tap('codex')
    await tap('tab', 5)
    await page.locator('.recipe-grid').waitFor()
    assert.equal(await page.locator('.recipe-grid .discovered').count(), 12)
    await capture(3)

    await load(save())
    await tap('daily')
    await view('route')
    await capture(4)
    await load(save())
    const token = encodeChallenge(fromResult(completed, '星砂', 0))
    await page.goto(url + '/#c=' + token)
    await page.locator('[data-act="acceptDuel"]').waitFor()
    await capture(5)

    const dataUrl = (path: string) => 'data:image/' + (path.endsWith('.jpg') ? 'jpeg' : 'png') +
      ';base64,' + readFileSync(path).toString('base64')
    const write = (path: string, base64: string) => writeFileSync(path, Buffer.from(base64, 'base64'))
    const feature = await page.evaluate(async ({ image }) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1024; canvas.height = 500
      const ctx = canvas.getContext('2d', { alpha: false })!
      const sky = ctx.createRadialGradient(777, 237, 25, 714, 218, 695)
      sky.addColorStop(0, '#365656'); sky.addColorStop(.57, '#24293e'); sky.addColorStop(1, '#101322')
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 1024, 500)
      for (let i = 0; i < 85; i++) {
        const x = (i * 163 + 37) % 1024, y = (i * i * 83 + 31) % 500
        ctx.fillStyle = i % 3 ? '#a9ddc694' : '#edcf8e9e'
        ctx.beginPath(); ctx.arc(x, y, i % 8 ? 1 : 2, 0, Math.PI * 2); ctx.fill()
      }
      ctx.strokeStyle = '#b5966c70'; ctx.lineWidth = 1
      ctx.strokeRect(22, 22, 980, 456)
      const gem = (x: number, y: number, size: number, shade: string) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4)
        ctx.shadowBlur = 24; ctx.shadowColor = shade; ctx.fillStyle = shade
        ctx.fillRect(-size / 2, -size / 2, size, size)
        ctx.shadowBlur = 0; ctx.strokeStyle = '#ffefd0a0'
        ctx.strokeRect(-size / 2 + 4, -size / 2 + 4, size - 8, size - 8)
        ctx.restore()
      }
      const icon = new Image()
      icon.src = image
      await icon.decode()
      ctx.save()
      ctx.beginPath(); ctx.arc(766, 271, 165, 0, 2 * Math.PI); ctx.clip()
      ctx.drawImage(icon, 530, 26, 472, 472)
      ctx.restore()
      ctx.strokeStyle = '#caa974'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(766, 271, 165, 0, 2 * Math.PI); ctx.stroke()
      gem(626, 104, 42, '#82d0b3'); gem(890, 99, 35, '#dda865'); gem(948, 352, 34, '#d4787e')
      gem(581, 344, 29, '#739fc4'); gem(855, 429, 23, '#dda865')
      await document.fonts.load('900 74px "GenSen Game Display"', '方塊煉金術')
      ctx.fillStyle = '#f9e5b7'
      ctx.font = '900 74px "GenSen Game Display"'; ctx.fillText('方塊煉金術', 71, 249)
      ctx.fillStyle = '#b9dfd0'; ctx.font = '500 36px "GenSen Game"'
      await document.fonts.load(ctx.font, 'BLOCKALCHEMY')
      ctx.letterSpacing = '4px'; ctx.fillText('BLOCKALCHEMY', 75, 305)
      return canvas.toDataURL('image/jpeg', .96).split(',')[1]
    }, { image: dataUrl(folder + '/icon.png') })
    write(folder + '/feature.jpg', feature)

    const sources = files.map(file => dataUrl(folder + '/' + file + '.png'))
    for (const [index, name] of [[0, 'board'], [2, 'fusion']] as const) {
      const thumb = await page.evaluate(async source => {
        const image = new Image()
        image.src = source
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = 540; canvas.height = 960
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = '#101322'; ctx.fillRect(0, 0, 540, 960)
        const height = 540 * image.height / image.width
        ctx.drawImage(image, 0, (960 - height) / 2, 540, height)
        return canvas.toDataURL().split(',')[1]
      }, sources[index])
      write('public/screenshots/' + name + '.png', thumb)
    }
    const collage = await page.evaluate(async sources => {
      const gallery = document.createElement('main')
      gallery.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#101322;padding:22px 16px;box-sizing:border-box;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:175px repeat(2,205px);align-content:center;gap:10px'
      for (const [i, src] of sources.entries()) {
        const img = new Image()
        img.src = src
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;min-width:0;min-height:0'
        if (!i) img.style.gridColumn = 'span 2'
        gallery.append(img)
      }
      document.body.append(gallery)
      await Promise.all([...gallery.querySelectorAll('img')].map(img => img.decode()))
      return gallery.children.length
    }, [dataUrl(folder + '/feature.jpg'), dataUrl(folder + '/icon.png'), ...sources])
    assert.equal(collage, 8)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: 'docs/screenshots/r24-play-overview.png', scale: 'css' })

    await load(save())
    await tap('settings')
    await tap('about')
    assert.equal(await page.getByRole('link', { name: '隱私權政策' }).getAttribute('href'), '/privacy#zh')
    for (const lang of ['zh', 'en']) {
      await page.goto('about:blank')
      const scripts: string[] = []
      const check = (request: import('playwright-core').Request) => {
        if (request.resourceType() === 'script') scripts.push(request.url())
      }
      page.on('request', check)
      const response = await page.goto(url + '/privacy#' + lang, { waitUntil: 'domcontentloaded' })
      assert.equal(response?.status(), 200)
      await fonts()
      await page.locator('#' + lang).scrollIntoViewIfNeeded()
      await page.screenshot({ path: 'docs/screenshots/r24-privacy-' + lang + '.png', scale: 'css' })
      assert.deepEqual(scripts, [])
      page.off('request', check)
    }
    assert.deepEqual(errors, [])
    console.log({ initialGzip, playScreens: files.length, capture: '1170 × 2070', privacyScripts: 0 })
  } finally { await context.close() }
} finally { server.close() }
