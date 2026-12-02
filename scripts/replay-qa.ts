import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { dragFixture, measureDrag } from './drag-qa'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'
import { chooseNode, evaluate, newRun } from '../src/core/game'
import { grant } from '../src/core/shop'
import { fresh, type Save } from '../src/core/profile'
import { packBoard } from '../src/core/replay'
import type { Run } from '../src/core/model'

const port = 45812
const server = await auditServer(false, port)
try {
  const { context, page, url } = await localBrowser(1, port)
  try {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(14000)
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      if (!location.hash.startsWith('#fixture=')) return
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(9)))
      localStorage.removeItem('blockalchemy.save.backup')
      history.replaceState(null, '', '/')
    })
    const click = (act: string) =>
      page
        .locator('[data-act="' + act + '"]')
        .last()
        .click()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const scene = (kind: string) => page.locator('.cinema[data-scene="' + kind + '"]')
    const snap = (name: string) => page.screenshot({ path: 'docs/screenshots/r11-' + name + '.png' })
    const load = async (run: Run, configure?: (s: Save) => void) => {
      const s = fresh()
      s.run = run
      s.profile.tutorial = true
      s.profile.tips = ['potion', 'hud', 'route', 'boss', 'shop']
      configure?.(s)
      await page.goto('about:blank')
      await page.goto(url + '/#fixture=' + encodeURIComponent(JSON.stringify(s)))
      await click('resume')
      await page.locator('#screen:not(.v-home)').waitFor()
    }
    const drop = async (tray: number, x: number, y: number) => {
      await page.locator('[data-tile="' + tray + '"]').tap()
      const b = (await page.locator('#board').boundingBox())!
      for (let i = 0; i < 2; i++)
        await page.touchscreen.tap(b.x + ((x + 0.5) * b.width) / 8, b.y + ((y + 0.5) * b.width) / 8)
    }
    const fixture = (round: number) => {
      const r = newRun(731)
      chooseNode(r, r.route.rows[0].indexOf('small'))
      r.phase = 'play'
      r.round = round
      r.route.path = [0, 1, 0]
      r.boss = r.order[Math.floor(round / 3)]
      r.target = 10000
      r.combo = 3
      r.relics = [0, 4, 23, 24].map((id) => grant(id))
      r.tray = [{ id: 0, element: 0, shape: 11, spin: 0 }, { id: 1, element: 2, shape: 0, spin: 0 }, null]
      for (let i = 0; i < 32; i++) if (i % 8) r.board[i] = { element: 0, piece: 0, born: 0 }
      for (const [i, e] of [
        [43, 1],
        [44, 1],
        [52, 3],
        [53, 3],
        [61, 2],
      ] as const)
        r.board[i] = { element: e, piece: 1, born: 0 }
      return r
    }
    const final = fixture(23)
    final.boss = final.order[7] = 'eclipse'
    await load(final)
    await drop(1, 5, 5) // First record a real preceding placement.
    await page.waitForTimeout(420)
    const before = (await read()).run!
    const expected = evaluate(before, before.tray[0]!, 0, 0)
    const landed = before.board.map((g) => g?.element ?? -1)
    expected.drop.forEach((j) => (landed[j] = 0))
    await drop(0, 0, 2)
    await scene('legend').waitFor()
    await page.waitForTimeout(110)
    await snap('legend-1')
    await page.waitForTimeout(490)
    await snap('legend-2')
    await page.waitForTimeout(935)
    await snap('legend-3')
    await scene('keeper').waitFor()
    await page.waitForTimeout(710)
    await snap('keeper')
    await page.locator('.v-clear').waitFor()
    const saved = await read(),
      clip = saved.run!.replay!.best!,
      hand = clip.events[clip.focus]
    assert.equal(clip.legend, true)
    assert(clip.focus > 0)
    assert.deepEqual(saved.run!.bestHand!.board, landed)
    assert.equal(hand.before, packBoard(before.board))
    assert.equal(hand.score, expected.score)
    assert.deepEqual(clip.triggers, expected.triggers)
    await click('continueClear')
    await scene('ending').waitFor()
    const began = Date.now()
    await page.waitForTimeout(2540)
    await snap('ending')
    await page.locator('.v-end').waitFor()
    const endingMs = Date.now() - began
    assert(endingMs >= 8500 && endingMs <= 11000)
    assert((await read()).profile.sky.titles.includes(12))
    console.log(
      'First ending',
      endingMs,
      'ms. Highlight',
      hand.score,
      'points;',
      clip.events.length,
      'events',
    )
    await click('share')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          document.body.dataset.sent = data.files?.[0]?.type + ':' + data.files?.[0]?.size
        },
      })
    })
    await click('film')
    await page.locator('.film-work progress').waitFor()
    await page.locator('.download-film').waitFor({ timeout: 40000 })
    await page.locator('.send-film').click()
    const download = page.waitForEvent('download')
    await page.locator('.download-film').click()
    const file = await download,
      extension = file.suggestedFilename().split('.').pop()
    assert(extension === 'mp4' || extension === 'webm')
    mkdirSync('docs/media', { recursive: true })
    const path = 'docs/media/r11-replay.' + extension
    await file.saveAs(path)
    const bytes = readFileSync(path)
    assert(bytes.length > 1000 && bytes.length <= 6000000)
    assert.equal(
      await page.locator('body').getAttribute('data-sent'),
      'video/' + extension + ':' + bytes.length,
    )
    // Decode the bytes read from the downloaded artifact. Inspect two board frames and the final score glyphs.
    const playback = await page.evaluate(
      async ({ base64, extension, score }) => {
        const scoreFont = '900 72px "GenSen Game Display"'
        const scoreLabel = '+' + score.toLocaleString('zh-TW')
        if (!(await document.fonts.load(scoreFont, scoreLabel)).length) throw Error('Missing game font')
        const data = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))
        const src = URL.createObjectURL(new Blob([data], { type: 'video/' + extension }))
        const video = document.createElement('video')
        video.src = src
        video.muted = true
        video.playsInline = true
        const canvas = document.createElement('canvas')
        canvas.width = 720
        canvas.height = 1280
        const c = canvas.getContext('2d', { willReadFrequently: true })!
        const boards: number[][] = []
        let scoreOverlap = 0,
          frames = 0
        function sampleBoard() {
          const rgb = c.getImageData(0, 0, 720, 1280).data
          const colors = [
            [34, 53, 64],
            [202, 89, 85],
            [65, 154, 184],
            [65, 168, 139],
            [194, 146, 70],
            [108, 105, 123],
          ]
          return Array.from({ length: 64 }, (_, i) => {
            const offset = 4 * ((331 + (i >> 3) * 78 + 48) * 720 + 48 + (i % 8) * 78 + 16)
            const dist = colors.map((col) => col.reduce((sum, n, k) => sum + (rgb[offset + k] - n) ** 2, 0))
            return dist.indexOf(Math.min(...dist)) - 1
          })
        }
        const done = new Promise<void>((ok, fail) => {
          video.onended = () => ok()
          video.onerror = () => fail(Error('Decode error'))
        })
        function inspect(_: number, frame: VideoFrameCallbackMetadata) {
          frames++
          if (
            (!boards.length && frame.mediaTime >= 2.38) ||
            (boards.length === 1 && frame.mediaTime >= 6.1)
          ) {
            c.drawImage(video, 0, 0)
            boards.push(sampleBoard())
            if (boards.length === 2) {
              const actual = c.getImageData(0, 985, 720, 116).data
              c.fillStyle = '#10212b'
              c.fillRect(0, 985, 720, 116)
              c.font = scoreFont
              c.textAlign = 'center'
              c.textBaseline = 'middle'
              c.fillStyle = '#fff2cf'
              c.fillText(scoreLabel, 360, 1044, 640)
              const reference = c.getImageData(0, 985, 720, 116).data
              let both = 0,
                either = 0
              for (let i = 0; i < actual.length; i += 4) {
                const a = actual[i] > 180,
                  b = reference[i] > 180
                if (a && b) both++
                if (a || b) either++
              }
              scoreOverlap = both / Math.max(1, either)
            }
          }
          video.requestVideoFrameCallback(inspect)
        }
        try {
          video.requestVideoFrameCallback(inspect)
          await video.play()
          await done
          return {
            boards,
            scoreOverlap,
            frames,
            width: video.videoWidth,
            height: video.videoHeight,
            seconds: video.currentTime,
          }
        } finally {
          video.removeAttribute('src')
          video.load()
          URL.revokeObjectURL(src)
        }
      },
      { base64: bytes.toString('base64'), extension, score: hand.score },
    )
    assert.deepEqual(playback.boards[0], landed)
    const afterClear = [...landed]
    expected.removed.forEach((i) => {
      afterClear[i] = -1
    })
    assert.deepEqual(playback.boards[1], afterClear)
    assert.deepEqual(
      playback.boards[1],
      [...hand.after].map((c) => (c.charCodeAt(0) - 49) % 5),
    )
    assert(playback.scoreOverlap > 0.93)
    assert(playback.seconds > 6 && playback.seconds <= 8)
    assert.equal(playback.width, 720)
    assert.equal(playback.height, 1280)
    console.log(path, bytes.length, 'bytes', JSON.stringify({ ...playback, boards: undefined }))
    await click('close')
    await page.locator('.share-print').waitFor()
    await click('close')
    await click('finish')
    await page.reload()
    await click('stats')
    await page.evaluate(() => {
      const supports = MediaRecorder.isTypeSupported.bind(MediaRecorder)
      MediaRecorder.isTypeSupported = (mime) => mime.startsWith('video/webm') && supports(mime)
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => false })
    })
    await click('lastFilm')
    await page.locator('.film-work video').waitFor({ timeout: 40000 })
    assert((await page.locator('.download-film').getAttribute('download'))?.endsWith('.webm'))
    assert.equal(await page.locator('.send-film').count(), 0)
    assert.deepEqual((await read()).lastReplay, clip)
    const coast = fixture(2)
    coast.boss = coast.order[0] = 'stone'
    await load(coast)
    await drop(0, 0, 2)
    await scene('legend').locator('button').click()
    await scene('keeper').locator('button').click()
    await click('continueClear')
    await click('next')
    await scene('voyage').waitFor()
    await page.waitForTimeout(830)
    await snap('voyage')
    await scene('voyage').locator('button').click()
    await page.locator('.v-route').waitFor()
    const chain = fixture(0)
    chain.boss = null
    chain.target = 1000000
    chain.combo = 14
    chain.relics = []
    await load(chain)
    await drop(0, 0, 2)
    await page.waitForTimeout(1260)
    assert.equal(await page.locator('#app').getAttribute('data-combo-tier'), '3')
    await snap('combo-15')
    const repeat = structuredClone(saved.run!)
    repeat.ending = 'short'
    await load(repeat, (s) => {
      s.profile.sky.titles = [12]
    })
    await click('continueClear')
    await scene('ending').waitFor()
    const short = Date.now()
    await page.locator('.v-end').waitFor()
    assert(Date.now() - short < 2500)
    await load(coast, (s) => {
      s.profile.settings.reducedMotion = true
    })
    await drop(0, 0, 2)
    await scene('legend').waitFor()
    const reduced = Date.now()
    await page.locator('.v-clear').waitFor()
    assert(Date.now() - reduced < 1400)
    const cdp = await context.newCDPSession(page)
    try {
      await measureDrag(page, cdp, dragFixture(), (run, reduced) =>
        load(run, (s) => {
          s.profile.settings.reducedMotion = reduced
        }),
      )
    } finally {
      await cdp.detach()
    }
    const html = readFileSync('dist/index.html', 'utf8')
    const initial = new Set([...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]))
    assert(initial.size > 0)
    assert(![...initial].some((f) => /cinema|replayFilm|highlight/.test(f)))
    const gzip = [...initial].reduce((n, f) => n + gzipSync(readFileSync('dist' + f)).length, 0)
    assert(gzip <= 70000)
    assert.deepEqual(errors, [])
    console.log('Initial JS gzip', gzip, 'bytes. Console and page errors', errors.length)
  } finally {
    await context.close()
  }
} finally {
  server.close()
}
