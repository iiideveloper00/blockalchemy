import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chooseNode, newRun, place } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const before = process.argv.includes('--before')
const stage = before ? 'before' : 'after'
const round = process.env.QA_ROUND ?? 'r19'
const dir = before ? '.qa/r19-baseline' : 'dist'
const port = before ? 4520 : 4521
const day = '2026-12-02'
const standard = { width: 390, height: 844 }
const short = { width: 360, height: 600 }
const fontSizes = before ? {} : Object.fromEntries(
  readdirSync('public/fonts').filter(file => file.endsWith('.woff2')).map(file =>
    [file, statSync('public/fonts/' + file).size]),
)
const initialJs = [...readFileSync(dir + '/index.html', 'utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
  .map(([, file]) => ({ file, gzip: gzipSync(readFileSync(dir + file)).length }))
const server = await auditServer(before, port, dir)
try {
  const worker = process.env.QA_WORKER === '2' || before ? 2 : 1
  const { context, page, url } = await localBrowser(worker, port)
  try {
    const dev = await context.newCDPSession(page)
    await dev.send('DOM.enable')
    await dev.send('CSS.enable')
    await dev.send('Network.enable')
    await dev.send('Network.setCacheDisabled', { cacheDisabled: true })
    const errors: string[] = []
    const fonts: unknown[] = []
    const fit: unknown[] = []
    const downloaded = new Map<string, number>()
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('response', response => {
      const path = new URL(response.url()).pathname
      if (path.endsWith('.woff2') && response.ok() && !response.fromServiceWorker()) {
        downloaded.set(path, Number(response.headers()['content-length']))
      }
    })
    page.setDefaultTimeout(10000)
    await page.clock.setFixedTime(new Date(day + 'T07:00:00Z'))
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => false })
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', location.pathname)
      }
    })
    function fixture(lang: 'zh' | 'en') {
      const save = fresh(day)
      save.profile.tutorial = true
      save.profile.tips = ['hud', 'potion', 'shop', 'route', 'boss']
      Object.assign(save.profile.settings, { language: lang, music: 0, sound: 0, speed: 4, reducedMotion: true })
      Object.assign(save.profile.workshop, { familiar: 0, owned: [0], worn: [0, -1, -1, -1, -1, -1] })
      return save
    }
    async function load(save: Save, size = standard) {
      await page.setViewportSize(size)
      await page.goto('about:blank')
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(save)))
      await page.locator('.workshop-ready').waitFor()
    }
    const tap = (action: string, index?: number) =>
      page.locator(`[data-act="${action}"]` + (index === undefined ? '' : `[data-n="${index}"]`)).last().tap()
    const settled = () => page.evaluate(async () => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      await document.fonts.ready
    })
    const captures = round === 'r19' ? 'docs/screenshots' : '.qa/' + round + '-fonts'
    mkdirSync(captures, { recursive: true })
    async function shot(name: string) {
      await settled()
      await page.screenshot({ path: `${captures}/${round}-${stage}-${name}.png` })
    }
    async function check(screen: string, selector: string, heavy = false) {
      if (before) return
      const node = page.locator(selector).first()
      const family = heavy ? 'GenSen Game Display' : 'GenSen Game'
      const result = await node.evaluate(async (el, family) => {
        const style = getComputedStyle(el)
        const text = el.textContent!.trim()
        if (!text) throw Error('Font probe needs visible text')
        const spec = `${style.fontWeight} ${style.fontSize} "${family}"`
        const loaded = await document.fonts.load(spec, text)
        return { text, family: style.fontFamily, weight: style.fontWeight, check: document.fonts.check(spec, text),
          loaded: loaded.map(face => ({ family: face.family, status: face.status })) }
      }, family)
      assert(result.family.includes(family))
      assert(result.check && result.loaded.length > 0 && result.loaded.every(face => face.status === 'loaded'))
      const { root } = await dev.send('DOM.getDocument')
      const { nodeId } = await dev.send('DOM.querySelector', { nodeId: root.nodeId, selector })
      const actual = (await dev.send('CSS.getPlatformFontsForNode', { nodeId })).fonts
      assert(actual.length > 0 && actual.every(font => font.isCustomFont && /GenSen/i.test(font.familyName)),
        JSON.stringify({ screen, selector, actual }))
      const entry = { screen, selector, ...result, actual }
      fonts.push(entry)
      console.log(screen, selector, result.family, result.weight, 'check:', result.check, actual)
    }
    const totalFonts = Object.values(fontSizes).reduce((sum, size) => sum + size, 0)
    assert(initialJs.length > 0 && initialJs.reduce((sum, item) => sum + item.gzip, 0) <= 70000)
    assert(totalFonts <= 1_300_000)
    const firstHome: unknown[] = []
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    for (const lang of before ? ['zh'] as const : ['zh', 'en'] as const) {
      await load(fixture(lang))
      await settled()
      await check(lang + ' home', '.studio .mast h1', true)
      await check(lang + ' home', '.start-card strong')
      await check(lang + ' home', '.sky-key b')
      if (!before) {
        const files = [...downloaded].map(([name, bytes]) => ({ name, bytes }))
        const bytes = files.reduce((sum, file) => sum + file.bytes, 0)
        assert(bytes > 0 && bytes <= 450000, JSON.stringify({ files, errors }))
        firstHome.push({ lang, downloaded: files, bytes })
        downloaded.clear()
      }
      if (lang === 'zh') await shot('home')
    }
    await dev.send('Network.setBypassServiceWorker', { bypass: false })

    for (const size of before ? [short] : [short, { width: 360, height: 640 }, standard, { width: 430, height: 932 }]) {
      await load(fixture('zh'), size)
      await settled()
      const measured = await page.evaluate(() => {
        const panel = document.querySelector('.workshop-panel')!.getBoundingClientRect()
        const scene = document.querySelector<SVGSVGElement>('.workshop-stage .scene')!
        const view = scene.viewBox.baseVal
        const matrix = scene.getScreenCTM()!
        const from = new DOMPoint(0, 0).matrixTransform(matrix)
        const to = new DOMPoint(view.width, view.height).matrixTransform(matrix)
        const pal = document.querySelector('.home-familiar svg')!.getBoundingClientRect()
        return { sceneWidth: to.x - from.x, sceneHeight: to.y - from.y, innerWidth: panel.width - 2,
          floorVisible: to.y <= panel.bottom + 0.5, familiarVisible: pal.top >= panel.top && pal.bottom <= panel.bottom + 0.5 }
      })
      if (!before) {
        assert(Math.abs(measured.sceneWidth - measured.innerWidth) < 1, JSON.stringify(measured))
        assert(measured.floorVisible && measured.familiarVisible, JSON.stringify(measured))
      }
      fit.push({ ...size, ...measured })
      if (size === short) await shot('home-short')
    }

    let digits: Record<string, number[]> | undefined
    for (const lang of before ? ['zh'] as const : ['zh', 'en'] as const) {
      const saved = fixture(lang)
      const r = newRun(42)
      r.route.rows[0][0] = 'small'
      assert(chooseNode(r, 0))
      r.phase = 'play'
      r.combo = 3
      r.score = 168
      r.tray = [{ id: 0, shape: 0, element: 1, spin: 0 }, null, null]
      for (let i = 40; i < 47; i++) r.board[i] = { element: 1, born: 0, piece: -1 }
      saved.run = r
      await load(saved)
      await tap('resume')
      await page.locator('#chain .hot b').waitFor()
      await check(lang + ' play', '.region-title b')
      await check(lang + ' play', '#score', true)
      await check(lang + ' play', '#chain .hot b', true)
      await check(lang + ' play', '#wallet')
      if (!before && lang === 'zh') {
        digits = await page.evaluate(() => {
          const c = document.createElement('canvas').getContext('2d')!
          return Object.fromEntries(['#score', '#wallet', '#steps b', '#chain .hot b'].map(selector => {
            const style = getComputedStyle(document.querySelector(selector)!)
            c.font = `${style.fontWeight} 100px ${style.fontFamily}`
            return [selector, [...'0123456789'].map(digit => c.measureText(digit).width)]
          }))
        })
        for (const [selector, advances] of Object.entries(digits)) assert.equal(new Set(advances).size, 1, selector)
      }
      if (lang === 'zh') await shot('play')
      assert(place(r, 0, 7, 5))
      assert(r.clearPending)
      await load(saved)
      await tap('resume')
      await page.locator('.clearance h1').waitFor()
      await check(lang + ' settlement', '.clearance h1', true)
      if (lang === 'zh') {
        await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>('[data-balance]')].every(el =>
          Number(el.textContent!.replaceAll(',', '')) === Number(el.dataset.balance)))
        await shot('clear')
        await tap('share')
        await page.locator('.share-print').evaluate((img: HTMLImageElement) => img.decode())
        await shot('share')
        await tap('close')
      }
      await tap('continueClear')
      await page.locator('.stock-card').first().waitFor()
      await check(lang + ' shop', '.v-shop .bar > strong')
      if (lang === 'zh') await shot('shop')
    }
    await load(fixture('zh'))
    await tap('decorateWorkshop')
    await tap('workshopSlot', 0)
    await page.locator('.furnishing-key').first().waitFor()
    await shot('workshop')

    if (!before) {
      await tap('workshopPhoto')
      const postcard = await page.locator('.workshop-card-preview').evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        return { width: img.naturalWidth, height: img.naturalHeight }
      })
      assert.deepEqual(postcard, { width: 1080, height: 1350 })
      await page.evaluate(() => navigator.serviceWorker.register('/sw.js').then(() => undefined))
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 40000 })
      const cached = await page.evaluate(async () => {
        const keys = await caches.keys()
        const cache = await caches.open(keys.find(key => key.startsWith('blockalchemy-'))!)
        return (await cache.keys()).map(request => new URL(request.url).pathname)
      })
      for (const file of Object.keys(fontSizes)) assert(cached.includes('/fonts/' + file), file)
      await new Promise<void>(done => {
        server.close(() => done())
        server.closeAllConnections()
      })
      await context.setOffline(true)
      try {
        await dev.send('Network.emulateNetworkConditions', {
          offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
        })
        const response = await page.reload()
        await page.locator('.studio .mast h1').waitFor()
        assert(response?.fromServiceWorker())
        await page.waitForFunction(() => !navigator.onLine && !!navigator.serviceWorker.controller)
        await check('offline home', '.studio .mast h1', true)
        await check('offline home', '.start-card strong')
      } finally { await context.setOffline(false) }
    }
    assert.deepEqual(errors, [])
    const report = { firstHome, initialJs, fontSizes, totalFonts, fonts, digits, workshop: fit, errors }
    mkdirSync('docs/audit', { recursive: true })
    writeFileSync(`docs/audit/${round}-fonts-${stage}.json`, JSON.stringify(report, null, 2) + '\n')
    console.log(JSON.stringify({ firstHome, initialJs, fontSizes, totalFonts, fit, errors }))
  } finally { await context.close() }
} finally { server.close() }
