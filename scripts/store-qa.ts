import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { bestMove } from '../src/core/ai'
import { chooseNode, evaluate, newRun, place } from '../src/core/game'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { fresh, type Save } from '../src/core/profile'
import { form } from '../src/core/shapes'
import { version } from '../package.json'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const posters = [
  ['01-lines', '拖一塊，煉成雙線', '#315952'],
  ['02-relics', '讓觸媒改寫規則', '#685147'],
  ['03-modes', '一口鍋，四種玩法', '#484763'],
  ['04-friends', '邀好友挑戰同一局', '#3d5567'],
  ['05-festival', '提盞燈，逛元宵', '#694049'],
] as const

const server = await auditServer(false, 4502)
try {
  const { context, page, url } = await localBrowser(1, 4502, 3)
  try {
    const errors: string[] = []
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    page.on('pageerror', err => { errors.push(err.message); console.error(err.message) })
    page.setDefaultTimeout(15_000)
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
    await page.setViewportSize({ width: 390, height: 710 })
    const homeFiles = new Set<string>()
    let measuring = false
    await page.exposeFunction('storeHomeReady', () => { measuring = false })
    page.on('request', req => {
      const path = new URL(req.url()).pathname
      if (measuring && path.endsWith('.js')) homeFiles.add(path)
    })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', '/')
      }
      new MutationObserver((_, observer) => {
        if (document.querySelector('.studio')) {
          void (window as Window & { storeHomeReady?: () => Promise<void> }).storeHomeReady?.()
          observer.disconnect()
        }
      }).observe(document, { childList: true, subtree: true })
    })
    const day = '2026-12-02'
    await page.clock.setFixedTime(new Date(day + 'T12:00:00+08:00'))
    function account(date: string) {
      const s = fresh(date)
      s.visits.lastActive = Date.parse(date + 'T12:00:00+08:00')
      s.profile.tutorial = true
      s.profile.tips = ['potion', 'hud', 'route', 'boss', 'shop']
      return s
    }
    const button = (name: string) => page.locator('[data-act="' + name + '"]').last()
    const click = (name: string) => button(name).click()
    async function load(s: Save) {
      await page.goto('about:blank')
      homeFiles.clear()
      measuring = true
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
      await button('settings').waitFor()
    }
    function homeBytes() {
      assert(!measuring && homeFiles.size > 0, 'Homepage was measured through first render')
      const entry = readFileSync('dist/index.html', 'utf8')
      for (const [, path] of entry.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)) homeFiles.add(path)
      const bytes = [...homeFiles].reduce((sum, f) => sum + gzipSync(readFileSync('dist' + f)).length, 0)
      assert(bytes <= 70_000, 'Initial JS gzip: ' + bytes)
      return bytes
    }

    const screens: Buffer[] = []
    async function capture(index: number) {
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map(img => img.decode()))
        await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))
      })
      const png = await page.screenshot({ scale: 'device' })
      assert.equal(png.readUInt32BE(16), 1170)
      assert.equal(png.readUInt32BE(20), 2130)
      screens[index] = png
      console.log('Captured', posters[index][0])
    }

    await load(account(day))
    const normal = homeBytes()
    await capture(2)
    const s = account(day), r = newRun(86, 'smith')
    chooseNode(r, r.route.rows[0].indexOf('small'))
    r.phase = 'play'
    while (r.turn < 9) {
      const m = bestMove(r)!
      assert(place(r, m.index, m.x, m.y))
    }
    const m = bestMove(r)!, tile = r.tray[m.index]!, hand = evaluate(r, tile, m.x, m.y)
    assert.equal(hand.lines.length, 2)
    s.run = r
    await load(s)
    await click('resume')
    const box = (await page.locator('#board').boundingBox())!
    const slot = (await page.locator('[data-tile="' + m.index + '"]').boundingBox())!
    const shape = form(tile), cell = box.width / 8
    await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + (m.x + shape.w / 2) * cell, box.y + (m.y + shape.h + 1.5) * cell, { steps: 4 })
    await page.locator('#estimate').filter({ hasText: String(hand.score) }).waitFor()
    await capture(0)
    await page.mouse.up()
    await click('continueClear')
    await page.locator('.v-shop').waitFor()
    await capture(1)
    const cleared = await page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    assert.equal(cleared.run!.last!.score, hand.score)
    const token = encodeChallenge(fromResult(cleared.run!, '星砂', 0))
    await load(account(day))
    await page.goto(url + '/#c=' + token)
    await button('acceptDuel').waitFor()
    await capture(3)

    const date = '2027-02-20'
    await page.clock.setFixedTime(new Date(date + 'T12:00:00+08:00'))
    await load(account(date))
    const festival = homeBytes()
    await click('festival')
    await page.locator('.feast-route').waitFor()
    await capture(4)

    await click('home')
    await click('settings')
    for (const [name, privacy, source] of [
      ['關於', '本遊戲不收集任何個人資料，存檔只存在你的裝置。', 'GitHub 原始碼'],
      ['About', 'The game collects no personal data. Your saves stay on this device.', 'Source on GitHub'],
    ]) {
      await page.getByRole('button', { name, exact: true }).click()
      const dialog = page.getByRole('dialog', { name, exact: true })
      await dialog.getByText(version, { exact: true }).waitFor()
      assert.equal(await dialog.getByRole('link', { name: source }).getAttribute('href'), 'https://github.com/iiideveloper00/blockalchemy')
      await dialog.getByRole('button', { name: privacy, exact: true }).click()
      await page.getByRole('dialog').getByText(privacy, { exact: true }).waitFor()
      await page.keyboard.press('Escape')
      await dialog.waitFor()
      await page.keyboard.press('Escape')
      assert(await button('about').isVisible())
      if (name === '關於') await click('lang')
    }

    // Composite only after capture, keeping every pixel of the original viewport in the frame.
    await page.goto('about:blank')
    for (const [i, [file, headline, accent]] of posters.entries()) {
      const data = await page.evaluate(async ({ headline, accent, png }) => {
        const canvas = document.createElement('canvas')
        canvas.width = 1080
        canvas.height = 1920
        const ctx = canvas.getContext('2d')!
        const screen = new Image()
        screen.src = png
        await screen.decode()
        const wash = ctx.createRadialGradient(540, 260, 20, 540, 420, 1550)
        wash.addColorStop(0, accent)
        wash.addColorStop(1, '#111a27')
        ctx.fillStyle = wash
        ctx.fillRect(0, 0, 1080, 1920)
        ctx.strokeStyle = '#b49364'
        ctx.lineWidth = 2
        ctx.strokeRect(24, 24, 1032, 1872)
        ctx.beginPath()
        ctx.moveTo(124, 69); ctx.lineTo(320, 69)
        ctx.moveTo(760, 69); ctx.lineTo(956, 69)
        ctx.stroke()
        ctx.textAlign = 'center'
        ctx.fillStyle = '#edcf9e'
        ctx.font = '600 26px Georgia, serif'
        ctx.letterSpacing = '8px'
        ctx.fillText('BLOCKALCHEMY', 540, 78)
        ctx.fillStyle = '#fff1cf'
        ctx.font = 'bold 85px "Microsoft JhengHei", system-ui, sans-serif'
        ctx.letterSpacing = '1px'
        ctx.fillText(headline, 540, 184)
        const width = 898, height = width * screen.height / screen.width, x = (1080 - width) / 2, y = 232
        ctx.fillStyle = '#16212a'
        ctx.shadowColor = '#071018'
        ctx.shadowBlur = 30
        ctx.fillRect(x - 5, y - 5, width + 10, height + 10)
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#d2ad78'
        ctx.strokeRect(x - 6, y - 6, width + 12, height + 12)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(screen, x, y, width, height)
        return canvas.toDataURL('image/png').split(',')[1]
      }, { headline, accent, png: 'data:image/png;base64,' + screens[i].toString('base64') })
      writeFileSync('docs/store/' + file + '.png', Buffer.from(data, 'base64'))
    }
    assert.deepEqual(errors, [])
    console.log('5 store posters · 1080 × 1920 · bilingual About OK · initial JS gzip', { normal, festival }, '· 0 browser errors')
  } finally { await context.close() }
} finally { server.close() }
