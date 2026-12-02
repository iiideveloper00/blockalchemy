import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { lessonDrops } from '../src/core/lesson'
import { auditServer } from './audit-server'
import { inspectLayout, type Finding } from './audit-layout'
import { localBrowser } from './mode-browser'
import { measureVisibleText } from './visible-text'

const port = 4518
const server = await auditServer(false, port)
try {
  const { context, page, url } = await localBrowser(2, port)
  try {
    const errors: string[] = [], measurements = [], loads: Record<string, number> = {}
    const layouts: { lang: string; id: string; width: number; height: number; issues: Finding[] }[] = []
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(7000)
    const day = '2026-12-02'
    let date = day
    await page.clock.install({ time: new Date(day + 'T12:00:00+08:00') })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'serviceWorker', { value: { register: () => new Promise(() => {}), addEventListener() {} } })
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', location.pathname)
      }
    })
    const htmlFiles = [...readFileSync('dist/index.html', 'utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)]
      .map(match => match[1])
    const initial = new Set<string>()
    let measuring = false
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (measuring && path.endsWith('.js')) initial.add(path)
    })
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('.studio')) {
          observer.disconnect()
          requestAnimationFrame(() => performance.mark('home-ready'))
        }
      })
      observer.observe(document, { childList: true, subtree: true })
    })
    const loc = (a: string, n?: number) => page.locator(`[data-act="${a}"]${n === undefined ? '' : `[data-n="${n}"]`}`).last()
    const tap = (a: string, n?: number) => loc(a, n).tap()
    const at = (v: string) => page.locator('.v-' + v).waitFor()
    const mood = (name: string) => page.locator(`[data-mood="${name}"]`).waitFor()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        const entrance = document.querySelector('.workshop-panel > :is(.workshop-stage, .familiar-picker)')
        await Promise.allSettled(entrance?.getAnimations().map(animation => animation.finished) ?? [])
      })
      await page.screenshot({ path: 'docs/screenshots/r18-' + name + '.png' })
      console.log('PNG', name)
    }
    const fixture = (familiar = -1, bond = 0) => {
      const s = fresh(date)
      const now = Date.parse(date + 'T12:00:00+08:00')
      s.visits.lastActive = now
      s.profile.tutorial = true
      s.profile.tips = ['hud', 'potion', 'shop', 'route', 'boss']
      Object.assign(s.profile.settings, { sound: 0, music: 0 })
      Object.assign(s.profile.workshop, { familiar, bond })
      s.profile.achievements = [0, 2, 6, 7, 8]
      return s
    }
    async function load(s: Save, size = { width: 390, height: 844 }) {
      await page.setViewportSize(size)
      await page.goto('about:blank')
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
      await at('home')
    }
    async function measureStart(label: string) {
      const entries = await page.evaluate(() => {
        const ready = performance.getEntriesByName('home-ready')[0]?.startTime
        return performance.getEntriesByType('resource').filter((entry) => entry.startTime <= ready)
          .map(entry => new URL(entry.name).pathname)
      })
      const programs = [...initial].filter(path => path.startsWith('/assets/program-'))
      if (label !== 'normal') assert.equal(programs.length, 1)
      const js = new Set([...htmlFiles, ...programs, ...entries.filter(path => path.endsWith('.js') && initial.has(path))])
      loads[label] = [...js].reduce((bytes, path) => bytes + gzipSync(readFileSync('dist' + path)).length, 0)
      assert(loads[label] <= 70000, 'Initial gzip ' + loads[label])
      assert(![...js].some(path => /workshop(?:Scene|Editor)|furnishings/i.test(path)), JSON.stringify([...js]))
      console.log('Initial JS gzip', label, loads[label], [...js])
    }
    function run(kind: 'place' | 'cheer' | 'combo' | 'sad' | 'win') {
      const r = newRun(42)
      r.route.rows[0][0] = 'small'
      assert(chooseNode(r, 0))
      r.phase = 'play'
      r.target = kind === 'win' ? 100 : 99999
      r.steps = kind === 'sad' ? 1 : 20
      r.combo = kind === 'combo' ? 2 : 0
      r.tray = [{ id: 0, shape: 0, element: 1, spin: 0 }, null, null]
      if (kind !== 'place' && kind !== 'sad')
        for (let i = 40; i < 47; i++) r.board[i] = { element: 1, born: 0, piece: -1 }
      return r
    }
    async function drop(anchor: number) {
      const tile = page.locator('[data-tile="0"]')
      await tile.tap()
      const box = (await page.locator('#board').boundingBox())!
      const p = { x: box.x + (anchor % 8 + 0.5) * box.width / 8, y: box.y + ((anchor >> 3) + 0.5) * box.height / 8 }
      await page.mouse.click(p.x, p.y)
      await page.mouse.click(p.x, p.y)
    }
    async function openedEditor() {
      await tap('decorateWorkshop')
      await at('workshop')
      await tap('workshopSlot', 0)
      await loc('furnishing', 0).waitFor()
    }

    measuring = true
    await load(fixture())
    await page.locator('.familiar-first-choice .familiar-choice').first().waitFor()
    measuring = false
    await measureStart('normal')
    await shot('chooser')
    await tap('pickFamiliar', 0)
    await tap('confirmFamiliar')
    await loc('petFamiliar').waitFor()
    await shot('stage-1')

    const panel = (await page.locator('.workshop-panel').boundingBox())!
    await page.mouse.move(panel.x + panel.width / 2, panel.y + panel.height / 2)
    await page.mouse.down()
    await at('workshop')
    await page.mouse.up()
    await tap('workshopSlot', 0)
    await tap('furnishing', 1)
    assert.match(await page.getByRole('dialog').innerText(), /星路/)
    await tap('close')
    await tap('furnishing', 0)
    assert.equal((await read()).profile.workshop.worn[0], -1)
    await shot('editor')
    await tap('workshopPhoto')
    const preview = page.locator('.workshop-card-preview')
    await preview.waitFor()
    const image = await preview.evaluate(async (el: HTMLImageElement) => {
      await el.decode()
      const bytes = await (await fetch(el.src)).arrayBuffer()
      return { width: el.naturalWidth, height: el.naturalHeight, bytes: Array.from(new Uint8Array(bytes)) }
    })
    assert.deepEqual([image.width, image.height], [1080, 1350])
    writeFileSync('docs/screenshots/r18-postcard-print.png', Buffer.from(image.bytes))
    await shot('postcard')
    await tap('close')
    await tap('confirmWorkshop')
    await loc('petFamiliar').waitFor()
    assert.equal((await read()).profile.workshop.worn[0], 0)
    await shot('home')
    const clicks = new Set<string>()
    for (let i = 0; i < 32 && clicks.size < 4; i++) {
      await tap('petFamiliar')
      await page.locator('.home-familiar:is([data-mood="heart"],[data-mood="twirl"],[data-mood="wink"],[data-mood="bow"])').waitFor()
      const name = (await loc('petFamiliar').getAttribute('data-mood'))!
      if (!clicks.has(name)) await shot('click-' + name)
      clicks.add(name)
    }
    assert.equal(clicks.size, 4)
    await tap('codex')
    await tap('tab', 4)
    await loc('workshopInfo', 0).waitFor()
    await shot('collection')
    await tap('wallPage', 1)
    assert.equal(await page.locator('[data-act="workshopInfo"]').count(), 12)
    await tap('wallPage', 2)
    assert.equal(await page.locator('[data-act="workshopInfo"]').count(), 6)
    await tap('back')
    await openedEditor()
    await tap('familiarPicker')
    await at('familiars')
    await tap('pickFamiliar', 2)
    await tap('confirmFamiliar')
    await at('workshop')
    await tap('back')
    await loc('petFamiliar').waitFor()
    assert.equal((await read()).profile.workshop.familiar, 2)

    for (const reaction of ['place', 'cheer', 'combo', 'sad', 'win'] as const) {
      const s = fixture(0)
      s.run = run(reaction)
      await load(s)
      await tap('resume')
      await at('play')
      await drop(reaction === 'place' || reaction === 'sad' ? 19 : 47)
      await mood(reaction)
      await shot(reaction)
    }
    const sleeper = fixture(1)
    sleeper.run = run('place')
    await load(sleeper)
    await tap('resume')
    await at('play')
    await page.locator('.hud-familiar[data-mood="idle"]').waitFor()
    const box = (await page.locator('#board').boundingBox())!
    const start = performance.now()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.locator('.hud-familiar[data-mood="sleep"]').waitFor({ timeout: 22000 })
    const sleepMs = Math.round(performance.now() - start)
    assert(sleepMs >= 19900 && sleepMs < 22000, 'Idle delay ' + sleepMs)
    console.log('Slept after', sleepMs, 'ms of idle')
    await shot('sleep')
    await page.locator('#board').click()
    await mood('idle')

    for (const stage of [2, 3]) {
      const s = fixture(0, stage === 2 ? 40 : 136)
      s.run = run('cheer')
      await load(s)
      await tap('resume')
      await at('play')
      await drop(47)
      await mood('grow')
      assert.equal((await read()).profile.workshop.bond, stage === 2 ? 48 : 144)
      await shot('growth-' + stage)
      await mood('idle')
      await tap('pause')
      await tap('home')
      await page.locator(`.home-familiar[data-stage="${stage}"]`).waitFor()
      await shot('stage-' + stage)
    }

    await load(fixture(0))
    await tap('settings')
    await tap('learn')
    await at('tutorial')
    const scores: number[] = []
    for (const [i, [anchor]] of lessonDrops.entries()) {
      await drop(anchor)
      if (i < 2) {
        await page.waitForFunction(total => document.querySelector('.gamebar b')?.textContent?.includes(total), (i + 2) + ' / 3')
        scores.push(Number((await page.locator('#score').innerText()).replace(/[^0-9]/g, '')))
      } else {
        await page.waitForFunction(() => document.querySelector('#score')?.textContent === '803')
        scores.push(803)
        await shot('tutorial-score')
      }
    }
    await at('settings')
    assert.deepEqual(scores, [168, 588, 803])

    async function inspect(lang: string, id: string) {
      await page.evaluate(() => new Promise<void>(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok()))))
      const plate = await page.screenshot({ style: '#screen *, #overlay * { -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
      const issues = await page.evaluate(inspectLayout, plate.toString('base64'))
      layouts.push({ lang, id, width: 360, height: 640, issues })
      console.log('Layout', lang, id, JSON.stringify(issues))
    }
    const small = { width: 360, height: 640 }
    for (const language of ['zh', 'en'] as const) {
      const s = fixture()
      s.profile.settings.language = language
      s.profile.settings.reducedMotion = true
      await load(s, small)
      await page.locator('.familiar-first-choice').waitFor()
      await inspect(language, 'chooser')
      await tap('pickFamiliar', 1)
      await tap('confirmFamiliar')
      await loc('petFamiliar').waitFor()
      await inspect(language, 'home')
      await openedEditor()
      await inspect(language, 'editor')
      const value = await page.evaluate(measureVisibleText)
      measurements.push({ language, ...value })
      assert(value.count <= 12, JSON.stringify(value))
      await tap('furnishing', 1)
      await inspect(language, 'source')
      await tap('close')
      await tap('workshopPhoto')
      await preview.waitFor()
      await inspect(language, 'postcard')
      await tap('close')
      await tap('familiarPicker')
      await at('familiars')
      await inspect(language, 'picker')
      await tap('back')
      await tap('back')
      await tap('codex')
      await tap('tab', 4)
      await loc('workshopInfo', 0).waitFor()
      await inspect(language, 'collection')
      s.profile.workshop.familiar = 1
      s.run = run('place')
      await load(s, small)
      await tap('resume')
      await at('play')
      const ms = await page.locator('.hud-familiar .familiar-eye').first().evaluate(el => getComputedStyle(el).animationName)
      assert.equal(ms, 'none')
      await inspect(language, 'hud')
    }
    date = '2027-03-23'
    initial.clear()
    measuring = true
    await page.clock.setSystemTime(new Date(date + 'T12:00:00+08:00'))
    const live = fixture(2)
    live.run = run('place')
    await load(live, small)
    await page.locator('.feast-banner[data-n="3"]').waitFor()
    await loc('petFamiliar').waitFor()
    measuring = false
    await measureStart('spring')
    await inspect('zh', 'home-active-event-with-run')
    mkdirSync('docs/audit', { recursive: true })
    const report = { loads, measurements, layouts, scores, sleepMs, errors }
    writeFileSync('docs/audit/r18-workshop.json', JSON.stringify(report, null, 2) + '\n')
    console.log(JSON.stringify({ loads, measurements, scores, errors }))
    assert.deepEqual(errors, [])
    assert.deepEqual(layouts.flatMap(({ issues }) => issues.filter(i =>
      ['overflow', 'truncation', 'small', 'overlap'].includes(i.kind))), [])
  } finally {
    await context.close()
  }
} finally {
  server.close()
}
