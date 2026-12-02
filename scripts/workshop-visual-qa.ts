import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { furnishingNames } from '../src/i18n/workshop'
import { familiarArt } from '../src/render/familiarArt'
import { inspectLayout, type Finding } from './audit-layout'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'
import { measureVisibleText } from './visible-text'

const before = process.argv.includes('--before')
const dir = before ? '.qa/r18b-before' : 'dist'
const port = 4519
const server = await auditServer(before, port, dir)
const standard = { width: 390, height: 844 }
const small = { width: 360, height: 640 }
const tall = { width: 430, height: 932 }
try {
  const { context, page, url } = await localBrowser(2, port)
  try {
    const errors: string[] = []
    const layouts: { name: string; lang: string; issues: Finding[] }[] = []
    const numbers: Record<string, unknown> = {}
    const day = '2026-12-02'
    await page.clock.install({ time: new Date(day + 'T12:00:00+08:00') })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'serviceWorker', { value: { addEventListener() {}, register: () => new Promise(() => {}) } })
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', location.pathname)
      }
    })
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', error => errors.push(error.message))
    const requests = new Set<string>()
    page.on('request', request => requests.add(new URL(request.url()).pathname))
    page.setDefaultTimeout(6500)
    const button = (action: string, n?: number) =>
      page.locator(`[data-act="${action}"]${n === undefined ? '' : `[data-n="${n}"]`}`).last()
    const tap = (action: string, n?: number) => button(action, n).tap()
    const shot = (name: string) => page.screenshot({ path: `docs/screenshots/r18b-${before ? 'before-' : 'after-'}${name}.png` })
    const at = (view: string) => page.locator('.v-' + view).waitFor()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const fixture = (familiar = 0, bond = 0, language: 'zh' | 'en' = 'zh', motion = false) => {
      const s = fresh(day)
      s.profile.tutorial = true
      s.profile.tips = ['hud', 'potion', 'shop', 'route', 'boss']
      Object.assign(s.profile.settings, { language, music: 0, sound: 0, reducedMotion: !motion })
      Object.assign(s.profile.workshop, { familiar, bond, owned: [0, 12, 17, 27], worn: [0, -1, 12, 17, -1, 27] })
      return s
    }
    async function load(s: Save, size = standard) {
      await page.setViewportSize(size)
      await page.goto('about:blank')
      requests.clear()
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
      await page.locator('.workshop-ready').waitFor()
      await page.evaluate(async () => {
        const el = document.querySelector('.workshop-panel > :is(.workshop-stage, .familiar-picker, .familiar-choices)')
        await Promise.allSettled(el?.getAnimations().map(a => a.finished) ?? [])
      })
    }
    async function editor(slot = 0) {
      await tap('decorateWorkshop')
      await at('workshop')
      await tap('workshopSlot', slot)
      await button('furnishing', -1).waitFor()
    }
    async function audit(name: string, lang: string) {
      const plate = await page.screenshot({ style: '#screen *, #overlay * { -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
      const issues = await page.evaluate(inspectLayout, plate.toString('base64'))
      layouts.push({ name, lang, issues })
      console.log('Layout', lang, name, JSON.stringify(issues))
    }
    const box = async (selector: string) => {
      const element = page.locator(selector)
      await element.first().waitFor()
      return element.first().evaluate(el => {
        const r = el.getBoundingClientRect()
        return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, left: r.left, right: r.right }
      })
    }
    async function hud(kind: number, language: 'zh' | 'en' = 'zh', size = standard) {
      const s = fixture(kind, 0, language), r = newRun(42)
      r.route.rows[0][0] = 'small'
      assert(chooseNode(r, 0))
      r.phase = 'play'
      r.target = 99999
      r.tray = [{ id: 0, shape: 0, element: 1, spin: 0 }, null, null]
      for (let i = 40; i < 47; i++) r.board[i] = { element: 1, born: 0, piece: -1 }
      s.run = r
      await load(s, size)
      await tap('resume')
      await at('play')
      const art = await box('.hud-familiar')
      const score = await box('.scorerow #score')
      if (!before) assert(art.right <= score.left, JSON.stringify({ art, score }))
      return art.width
    }
    async function pressPiece() {
      await page.locator('[data-tile="0"]').tap()
      const b = await box('#board')
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(b.left + b.width * 7.5 / 8, b.top + b.height * 5.5 / 8)
      await page.locator('.hud-familiar[data-mood="cheer"]').waitFor()
    }

    await load(fixture())
    const base = await box('.home-familiar .familiar-motion')
    const scene = await box('.workshop-panel')
    numbers.home = { familiarHeight: base.height, sceneHeight: scene.height, ratio: base.height / scene.height }
    console.log('Home', numbers.home)
    if (!before) assert(base.height / scene.height >= .22 && base.height / scene.height <= .28)
    await shot('home')
    await load(fixture(0, 144))
    await shot('growth')

    await load(fixture(-1))
    const silhouettes = page.locator('.familiar-choice .familiar-motion')
    const pickerArt = await silhouettes.evaluateAll(els => els.map(el => {
      const { width, height } = el.getBoundingClientRect()
      return { width, height }
    }))
    numbers.pickerArt = pickerArt
    await shot('chooser')
    if (!before) {
      assert(pickerArt.every(p => p.height >= 96), JSON.stringify(pickerArt))
      await load(fixture(-1, 0, 'zh', true))
      for (const [i, pose] of ['pounce', 'flutter', 'flare'].entries()) {
        await tap('pickFamiliar', i)
        const active = page.locator(`.familiar-choice [data-mood="${pose}"] .familiar-motion`)
        await active.waitFor()
        assert(await active.evaluate(el => getComputedStyle(el).animationName.startsWith('familiar-')))
        assert.equal((await read()).profile.workshop.familiar, -1)
      }
      await shot('chooser-preview')
      await tap('confirmFamiliar')
      await button('petFamiliar').waitFor()
      assert.equal((await read()).profile.workshop.familiar, 2)
    }

    await load(fixture())
    await tap('codex')
    await at('codex')
    await tap('tab', 4)
    await button('workshopInfo', 0).waitFor()
    await tap('wallPage', 1)
    await button('workshopInfo', 12).waitFor()
    await shot('silhouettes')
    await tap('back')
    await editor()
    await shot('editor')
    const stage = await box('.workshop-editor .workshop-stage')
    const strip = await box('.furnishing-strip')
    numbers.editor = { stage: stage.height, strip: strip.height, bottom: standard.height - strip.bottom }
    numbers.hud = await hud(0)
    await pressPiece()
    await shot('hud-cheer')
    await hud(1)
    await page.clock.fastForward(20100)
    await page.locator('.hud-familiar[data-mood="sleep"]').waitFor()
    await shot('hud-sleep')

    if (!before) {
      const viewportSizes = []
      for (const size of [small, standard, tall]) {
        await load(fixture(), size)
        await editor(5)
        const scene = await box('.workshop-editor .workshop-stage')
        const strip = await box('.furnishing-strip')
        const swatches = await page.locator('.furnishing-strip .furnishing-key').evaluateAll(els =>
          els.map(el => ({ width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height })))
        const keyWidth = Math.min(...swatches.map(k => k.width)), keyHeight = Math.min(...swatches.map(k => k.height))
        const text = await page.evaluate(measureVisibleText)
        assert.equal(text.count, 0)
        assert(keyWidth >= 64 && keyHeight >= 64)
        assert(size.height - strip.bottom <= 20)
        assert(await page.evaluate(() => !document.documentElement.scrollTop &&
          document.documentElement.scrollHeight === innerHeight))
        viewportSizes.push({ ...size, scene: scene.height, keyWidth, keyHeight, bottom: size.height - strip.bottom })
      }
      numbers.editorSizes = viewportSizes

      for (const language of ['zh', 'en'] as const) {
        await load(fixture(-1, 0, language), small)
        await audit('chooser', language)
        await tap('pickFamiliar', 1)
        await audit('chooser-preview', language)
        await tap('confirmFamiliar')
        await button('petFamiliar').waitFor()
        await audit('home', language)
        await editor()
        await audit('editor', language)
        await tap('familiarPicker')
        await at('familiars')
        await tap('pickFamiliar', 2)
        await audit('picker', language)
        await tap('confirmFamiliar')
        await at('workshop')
        await tap('workshopPhoto')
        const image = page.locator('.workshop-card-preview')
        await image.waitFor()
        assert.deepEqual(await image.evaluate(async (el: HTMLImageElement) => {
          await el.decode()
          return [el.naturalWidth, el.naturalHeight]
        }), [1080, 1350])
        await audit('postcard', language)
        await tap('close')
        await tap('back')
        await tap('codex')
        await at('codex')
        await tap('tab', 4)
        await button('workshopInfo', 0).waitFor()
        await audit('collection', language)
        await hud(0, language, small)
        await audit('hud', language)
      }

      async function masks(owned: boolean) {
        const s = fixture()
        s.profile.workshop.owned = owned ? Array.from({ length: 30 }, (_, i) => i) : []
        s.profile.workshop.worn.fill(-1)
        await load(s)
        await tap('codex')
        await at('codex')
        await tap('tab', 4)
        const masks: number[][] = []
        for (let p = 0; p < 3; p++) {
          if (p) await tap('wallPage', p)
          await button('workshopInfo', p * 12).waitFor()
          const locked = await page.locator('.furnishing-sample.locked').count()
          assert.equal(locked, owned ? 0 : await page.locator('.furnishing-sample').count())
          masks.push(...await page.locator('.furnishing-sample svg').evaluateAll(async arts => {
            const canvas = document.createElement('canvas')
            canvas.width = canvas.height = 96
            const ctx = canvas.getContext('2d')!
            const masks: number[][] = []
            for (const el of arts) {
              const img = new Image()
              const markup = new XMLSerializer().serializeToString(el)
              img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup)
              await img.decode()
              ctx.clearRect(0, 0, 96, 96)
              ctx.filter = getComputedStyle(el).filter
              ctx.drawImage(img, 0, 0, 96, 96)
              const pixels = ctx.getImageData(0, 0, 96, 96).data
              const occupied = []
              for (let i = 0; i < 96 * 96; i++) if (pixels[i * 4 + 3] >= 128) occupied.push(i)
              masks.push(occupied)
            }
            return masks
          }))
        }
        return masks
      }
      const colored = await masks(true), silhouettes = await masks(false)
      assert.equal(colored.length, 30)
      assert.equal(silhouettes.length, 30)
      numbers.silhouettes = colored.map((a, id) => {
        const b = new Set(silhouettes[id])
        assert(a.length > 100 && b.size > 100)
        const overlap = a.filter(pixel => b.has(pixel)).length
        const ratio = overlap / (a.length + b.size - overlap)
        const cols = [...b].map(i => i % 96), rows = [...b].map(i => Math.floor(i / 96))
        const fill = b.size / ((Math.max(...cols) - Math.min(...cols) + 1) * (Math.max(...rows) - Math.min(...rows) + 1))
        assert(ratio >= 0.8 && fill < 0.93, JSON.stringify({ id, ratio, fill }))
        return { id, name: furnishingNames[id][0], overlap: ratio, fill }
      })

      const html = readFileSync('dist/index.html', 'utf8')
      const initial = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(m => m[1])
      await page.clock.setSystemTime(new Date('2027-03-23T12:00:00+08:00'))
      await load(fixture())
      await page.locator('.feast-banner[data-n="3"]').waitFor()
      const program = [...requests].filter(path => path.startsWith('/assets/program-'))
      assert.equal(program.length, 1)
      const bytes = (paths: string[]) => [...new Set(paths)].reduce((total, path) => total + gzipSync(readFileSync('dist' + path)).length, 0)
      numbers.gzip = { normal: bytes(initial), spring: bytes([...initial, ...program]) }
      assert(bytes([...initial, ...program]) <= 70000)

      const artwork = Array.from({ length: 9 }, (_, i) =>
        `<div style="background: radial-gradient(ellipse, #465661, #25343e 75%); display:grid; place-items:center; border:1px solid #9b8463; border-radius:12px">${familiarArt(i % 3, Math.floor(i / 3)).replace('width="92" height="92"', 'width="110" height="110"')}</div>`).join('')
      await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#1e2934"><main style="height:calc(100dvh - 56px); margin:28px 14px; display:grid; gap:8px; grid-template-columns:repeat(3,1fr)">${artwork}</main></body>`)
      await page.screenshot({ path: 'docs/screenshots/r18b-familiars-9.png' })
    }
    const results = { ...numbers, layouts, errors }
    writeFileSync(`docs/audit/r18b-${before ? 'before' : 'after'}.json`, JSON.stringify(results, null, 2) + '\n')
    console.log(JSON.stringify({ ...numbers, silhouettes: undefined, errors }))
    assert.deepEqual(errors, [])
    assert.deepEqual(layouts.flatMap(entry => entry.issues.filter(issue =>
      ['overflow', 'truncation', 'small', 'overlap'].includes(issue.kind))), [])
  } finally {
    await context.close()
  }
} finally {
  server.close()
}
