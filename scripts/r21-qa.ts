import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { auditServer } from './audit-server'
import { inspectLayout, type Finding } from './audit-layout'
import { localBrowser } from './mode-browser'
import { bestMove } from '../src/core/ai'
import { advance, chooseNode, evaluate, nearestPlacement, newRun, place } from '../src/core/game'
import { alchemists, growthAt, type Alchemist, type Run } from '../src/core/model'
import { fresh, gardenerUnlock, type Save } from '../src/core/profile'
import { form } from '../src/core/shapes'
import { highlights } from '../src/core/replay'
import { accessible } from '../src/core/route'
import { newFigure } from '../src/render/newAlchemists'
import { plateDefs } from '../src/render/plateDefs'
import { heroText } from '../src/i18n/heroes'

const day = '2026-12-02'
const port = 4532
const folder = 'docs/screenshots'
const required = new Set(['overflow', 'truncation', 'small', 'overlap'])
mkdirSync(folder, { recursive: true })

function pathFor(r: Run) {
  const depth = r.route.path.length
  return r.route.rows[depth].findIndex((k, i) => ['small', 'large', 'boss'][depth] === k && accessible(r.route, i))
}
const mechanismOnHand = (r: Run) => r.hero === 'gardener' ?
  r.bestHand?.growth?.includes(3) : r.bestHand?.blast !== undefined
function verifySeed(hero: Alchemist, seed: number) {
  const r = newRun(seed, hero)
  let captured = false, sharable = false
  for (let stage = 0; stage < 3; stage++) {
    if (!chooseNode(r, pathFor(r))) return false
    r.phase = 'play'
    while (r.phase === 'play') {
      const m = bestMove(r)
      if (!m) return false
      const tile = r.tray[m.index]!
      tile.spin = m.spin
      const res = place(r, m.index, m.x, m.y)
      if (!res) return false
      const growth = r.board.map(g => growthAt(g, r.turn))
      captured ||= r.phase === 'play' && (hero === 'gardener' ?
        [1, 2, 3].every(k => growth.includes(k)) : res.blast !== undefined)
    }
    if (r.phase !== 'shop') return false
    sharable ||= !!mechanismOnHand(r)
    advance(r)
  }
  return captured && sharable
}
function starter(hero: Alchemist) {
  for (let seed = 1; seed < 500; seed++) if (verifySeed(hero, seed)) return newRun(seed, hero)
  throw Error('No reproducible opening for ' + hero)
}

const server = await auditServer(false, port)
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port)
  try {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    await page.clock.setFixedTime(new Date(day + 'T07:00:00Z'))
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: () => false })
      if (!location.hash.startsWith('#save=')) return
      localStorage.clear()
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
      history.replaceState(null, '', location.pathname)
    })
    page.setDefaultTimeout(8000)
    page.setDefaultNavigationTimeout(30000)
    const tap = (act: string, n?: number) =>
      page.locator(`[data-act="${act}"]${n === undefined ? '' : `[data-n="${n}"]`}`).last().tap()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const path = name.startsWith('r21b-') ? folder : '.qa/r21b-regression'
      mkdirSync(path, { recursive: true })
      await page.screenshot({ path: `${path}/${name}.png` })
    }
    const at = (view: string) => page.locator('.v-' + view).waitFor()
    const canvas = page.locator('#board')
    function setup(hero: Alchemist, lang: 'zh' | 'en' = 'zh') {
      const s = fresh(day)
      s.profile.heroes.push(8, 9)
      s.profile.preferredHero = alchemists.indexOf(hero)
      s.profile.tutorial = true
      s.profile.tips = ['hud', 'potion', 'shop', 'route', 'boss']
      Object.assign(s.profile.settings, { language: lang, sound: 0, music: 0, speed: 4 })
      return s
    }
    async function load(s: Save) {
      await page.goto('about:blank')
      await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
      await at('home')
    }
    async function enter(r: Run) {
      const col = pathFor(r)
      assert(col >= 0)
      await tap('focusNode', col)
      if (r.route.path.length === 2) {
        await tap('travel', col)
        await tap('enter')
      }
      await at('play')
      await page.locator('.round-banner').waitFor({ state: 'detached' })
    }
    async function drop(r: Run, afterCommit?: () => Promise<void>) {
      const m = bestMove(r)!
      assert(m)
      assert.equal(m.spin, r.tray[m.index]!.spin, 'QA opening uses unrotated starting pieces')
      const tile = r.tray[m.index]!
      await canvas.evaluate(el => el.setAttribute('data-qa-turn', ''))
      await page.locator(`[data-tile="${m.index}"]`).tap()
      const shape = form(tile, r.boss === 'mirror')
      const anchor = shape.cells.find(([dx, dy]) => {
        const p = nearestPlacement(r, tile, m.x + dx, m.y + dy)
        return p?.x === m.x && p.y === m.y
      })
      const box = (await canvas.boundingBox())!
      if (anchor) {
        const x = box.x + (m.x + anchor[0] + .5) * box.width / 8
        const y = box.y + (m.y + anchor[1] + .5) * box.height / 8
        await page.touchscreen.tap(x, y)
        await page.touchscreen.tap(x, y)
      } else {
        const button = (await page.locator(`[data-tile="${m.index}"]`).boundingBox())!
        await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2)
        await page.mouse.down()
        await page.mouse.move(box.x + (m.x + shape.w / 2) * box.width / 8,
          box.y + (m.y + 1.5 + shape.h) * box.height / 8)
        await page.mouse.up()
      }
      const played = (await read()).run!
      assert.equal(played.placements, r.placements + 1, JSON.stringify(m))
      assert.deepEqual(played.last?.drop, shape.cells.map(([x, y]) => 8 * (m.y + y) + m.x + x))
      await afterCommit?.()
      await page.locator('#board[data-qa-turn]').waitFor({ state: 'detached', timeout: 10000 })
      return played
    }
    const checked = []
    const layouts: { id: string; issues: Finding[] }[] = []
    async function audit(id: string) {
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const plate = await page.screenshot({
        style: '#app { --title-fill: none } #screen *, #overlay * { -webkit-text-fill-color: transparent !important; -webkit-text-stroke: 0 !important; text-shadow:none !important }',
      })
      const issues = (await page.evaluate(inspectLayout, plate.toString('base64'))).filter(i => required.has(i.kind))
      assert.deepEqual(issues, [], id)
      layouts.push({ id, issues })
    }

    for (const hero of ['gardener', 'sapper'] as const) {
      const s = setup(hero)
      await load(s)
      await page.locator('.workshop-ready').waitFor()
      await shot(hero + '-workshop')
      await tap('new')
      await at('choose')
      const demo = page.locator('.hero-rule')
      await demo.waitFor()
      const frame = () => demo.locator('.rule-frame').evaluateAll(g =>
        g.findIndex(el => getComputedStyle(el).opacity === '1'))
      const first = await frame()
      assert(first >= 0)
      await page.waitForTimeout(650)
      assert.notEqual(await frame(), first)
      await shot(hero + '-select')

      s.run = starter(hero)
      const seed = s.run.seed
      if (hero === 'sapper') s.profile.settings.speed = 2
      await load(s)
      await tap('resume')
      let reload = false, shownBlast = false, shared = false, shownFuse = false
      let game = (await read()).run!
      for (let stage = 0; stage < 3; stage++) {
        await enter(game)
        game = (await read()).run!
        while (game.phase === 'play') {
          if (hero === 'sapper' && !shownFuse && (game.fuse ?? 0) > 0 && game.fuse! < 4) {
            assert((await page.locator('.fuse-track i').evaluateAll(segments =>
              segments.map(el => el.getBoundingClientRect().width))).every(w => w >= 24))
            await shot('r21b-sapper-fuse')
            shownFuse = true
          }
          if (hero === 'sapper' && game.fuse === 4 && !reload) {
            await page.locator('.sapper-fuse.armed').waitFor()
            await page.locator('[data-sapper-armed] .charge-badge').first().waitFor()
            await shot('r21b-sapper-armed')
            await page.reload({ waitUntil: 'domcontentloaded' })
            await tap('resume')
            await at('play')
            assert.deepEqual((await read()).run!.board, game.board)
            assert.equal((await read()).run!.fuse, 4)
            assert.equal(await page.locator('.potions .slot').count(), 1)
            reload = true
          }
          const armed = game.fuse === 4
          game = await drop(game, armed && !shownBlast ? async () => {
            await page.locator('[data-detonating]').waitFor()
            await page.waitForTimeout(122)
            await shot('sapper-blast')
            shownBlast = true
          } : undefined)
          const ages = game.board.map(g => growthAt(g, game.turn))
          if (hero === 'gardener' && !reload && [1, 2, 3].every(i => ages.includes(i))) {
            await shot('gardener-board')
            await page.reload({ waitUntil: 'domcontentloaded' })
            await tap('resume')
            await at('play')
            const restored = (await read()).run!
            assert.deepEqual(restored.board, game.board)
            assert.equal(restored.turn, game.turn)
            assert.equal(restored.blooms, game.blooms)
            reload = true
          }
        }
        await at('clear')
        assert.equal(game.phase, 'shop')
        if (!shared && mechanismOnHand(game)) {
          await tap('share')
          const share = page.locator('.share-print')
          await share.waitFor()
          await share.evaluate(el => (el as HTMLImageElement).decode())
          assert.equal(await share.evaluate(el => (el as HTMLImageElement).naturalWidth), 1080)
          await shot(hero + '-share')
          const clips = highlights(game)
          await tap('film')
          if (clips.length > 1) await tap('recordFilm', 0)
          const film = page.locator('.film-print')
          await film.waitFor({ timeout: 22000 })
          const duration = await film.evaluate(async (el: HTMLVideoElement) => {
            if (el.readyState < 2) await new Promise<void>(resolve => el.addEventListener('loadeddata', () => resolve(), { once: true }))
            const seconds = Number.isFinite(el.duration) ? el.duration : 7.1
            await new Promise<void>(resolve => {
              el.addEventListener('seeked', () => resolve(), { once: true })
              el.currentTime = 2.64
            })
            return { seconds, width: el.videoWidth, height: el.videoHeight }
          })
          assert(duration.seconds >= 6.5)
          assert.equal(duration.width, 720)
          assert.equal(duration.height, 1280)
          await shot(hero + '-film')
          while (await page.getByRole('dialog').isVisible()) await tap('close')
          shared = true
        }
        await tap('continueClear')
        await tap('next')
        game = (await read()).run!
      }
      assert.equal(game.round, 3)
      assert(reload && shared && (hero === 'gardener' || shownBlast && shownFuse))
      checked.push({ hero, seed, reachedFloor: 2, placements: game.placements, lines: game.lines,
        highestHand: game.best, blooms: game.blooms ?? 0, blasts: game.blasts ?? 0, total: game.total })
      console.log(checked.at(-1))
    }

    const unlock = setup('apprentice')
    unlock.profile.heroes = [0, 1]
    unlock.profile.stats.placed = gardenerUnlock - 1
    unlock.run = newRun(77)
    assert(chooseNode(unlock.run, pathFor(unlock.run)))
    unlock.run.phase = 'play'
    await load(unlock)
    await tap('resume')
    await drop((await read()).run!)
    assert((await read()).pendingHeroReveals.includes(8))
    assert.equal(await page.locator('.hero-reveal').count(), 0)
    await tap('pause')
    await tap('home')
    const reveal = page.locator('.hero-reveal')
    await reveal.waitFor()
    const revealBounds = (await reveal.boundingBox())!
    assert(revealBounds.x <= 1 && revealBounds.y === 0 && revealBounds.width >= 388 && revealBounds.height === 844)
    for (const [name, time] of [['silhouette', 200], ['rays', 770], ['victory', 1400]] as const) {
      await reveal.evaluate((el, ms) => el.getAnimations({ subtree: true }).forEach(animation => {
        animation.pause()
        animation.currentTime = ms
      }), time)
      await shot('r21b-unlock-' + name)
    }
    await tap('revealTry')
    await at('choose')
    assert.equal(await page.locator('.hero-rule').getAttribute('data-hero-demo'), '8')
    assert.equal((await read()).profile.preferredHero, 8)
    assert(!(await read()).pendingHeroReveals.includes(8))
    await tap('start')
    await page.locator('[data-act="startRevealed"]').waitFor()
    assert.equal((await read()).run?.seed, 77)
    await tap('close')

    async function preview(x: number, y: number) {
      await page.locator('[data-tile="0"]').tap()
      const b = (await canvas.boundingBox())!
      await page.touchscreen.tap(b.x + (x + .5) * b.width / 8, b.y + (y + .5) * b.height / 8)
    }
    const garden = setup('gardener')
    garden.run = starter('gardener')
    assert(chooseNode(garden.run, pathFor(garden.run)))
    garden.run.phase = 'play'
    garden.run.turn = 10
    for (const [i, stage] of [1, 2, 3].entries()) garden.run.board[26 + i] = { element: 2, born: 9 - stage, piece: 0 }
    for (let x = 0; x < 7; x++) garden.run.board[40 + x] = { element: 2, born: x < 3 ? 5 : 9, piece: 0 }
    garden.run.tray[0] = { id: 0, shape: 0, element: 1, spin: 0 }
    await load(garden)
    await tap('resume')
    await at('play')
    const boardBounds = (await canvas.boundingBox())!
    const cellSize = boardBounds.width / 8
    const growthCrop = await page.screenshot({ clip: { x: boardBounds.x + 2 * cellSize, y: boardBounds.y + 3 * cellSize,
      width: 3 * cellSize, height: cellSize } })
    assert.equal(evaluate(garden.run, garden.run.tray[0], 7, 5).flowers, 3)
    await preview(7, 5)
    assert.equal(await page.locator('.flower-bonus').innerText(), '+3')
    assert.equal((await read()).run!.total, 0)
    await shot('r21b-gardener-preview')

    const charge = setup('sapper')
    charge.run = starter('sapper')
    assert(chooseNode(charge.run, pathFor(charge.run)))
    charge.run.phase = 'play'
    charge.run.fuse = 4
    charge.run.tray[0] = { id: 0, shape: 0, element: 0, spin: 0 }
    for (const i of [18, 19, 20, 26, 28, 34, 35, 36]) charge.run.board[i] = { born: 0, element: 1, piece: 1 }
    await load(charge)
    await tap('resume')
    await at('play')
    assert.equal(evaluate(charge.run, charge.run.tray[0], 3, 3).blast, 27)
    await preview(3, 3)
    const redOutline = await canvas.evaluate((el: HTMLCanvasElement) => {
      const d = el.width / 8, c = el.getContext('2d')!
      return [2.08, 4.92].every(x => {
        const [r, g, b] = c.getImageData(Math.round(x * d), Math.round(3.5 * d), 1, 1).data
        return r > 185 && r > g + 65 && r > b + 65
      })
    })
    assert(redOutline)
    assert.equal((await read()).run!.fuse, 4)
    await shot('r21b-sapper-preview')

    const locked = setup('apprentice')
    locked.profile.heroes = [0, 1]
    locked.profile.stats.placed = 212
    await load(locked)
    await tap('new')
    await at('choose')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    const progress = page.locator('.hero-card-figure.locked .locked-progress')
    await progress.waitFor()
    assert.equal(await progress.getAttribute('aria-valuenow'), '212')
    assert.equal(await progress.getAttribute('aria-valuemax'), '330')
    assert(await page.locator('[data-act="start"]').isDisabled())
    await shot('r21b-locked')

    const gallery = setup('apprentice')
    gallery.profile.heroes = alchemists.map((_, i) => i)
    await load(gallery)
    await tap('new')
    await at('choose')
    const cards: string[] = []
    for (const [id, hero] of alchemists.entries()) {
      if (id) await tap('hero', id)
      const demo = page.locator(`[data-hero-demo="${id}"]`)
      await demo.waitFor()
      await page.locator('.hero-card-figure .figure').evaluate(async el => {
        await Promise.all(el.getAnimations().map(a => a.finished.catch(() => {})))
      })
      const d = (await demo.boundingBox())!, p = (await page.locator('.hero-card-figure').boundingBox())!
      assert(d.width >= 140 && d.height >= 140, hero)
      const demoFrame = (time: number) => demo.evaluate((el, ms) => {
        el.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = ms })
        return [...el.querySelectorAll('.rule-frame')].findIndex(f => getComputedStyle(f).opacity === '1')
      }, time)
      assert.notEqual(await demoFrame(20), await demoFrame(1020), hero)
      await demoFrame((id >= 8 ? 4 : 3) * 500 + 30)
      cards.push((await page.screenshot({ clip: { x: p.x, y: Math.min(d.y,p.y),
        width: d.x + d.width - p.x, height: Math.max(d.y + d.height,p.y + p.height) - Math.min(d.y,p.y) } })).toString('base64'))
    }

    await page.setViewportSize({ width: 360, height: 640 })
    for (const lang of ['zh', 'en'] as const) for (const hero of ['gardener', 'sapper'] as const) {
      const s = setup(hero, lang)
      s.profile.settings.reducedMotion = true
      await load(s)
      await page.locator('.workshop-ready').waitFor()
      await audit(`${lang}/${hero}/home`)
      await tap('new')
      await at('choose')
      await audit(`${lang}/${hero}/selection`)
      await tap('heroInfo', s.profile.preferredHero)
      await page.getByRole('dialog').waitFor()
      await audit(`${lang}/${hero}/detail`)
      s.run = starter(hero)
      await load(s)
      await tap('resume')
      await enter(s.run)
      await audit(`${lang}/${hero}/battle`)
    }
    for (const lang of ['zh', 'en'] as const) {
      const s = setup('apprentice', lang)
      s.profile.heroes = [0, 1, 9]
      s.profile.stats.placed = 212
      s.profile.settings.reducedMotion = true
      s.pendingHeroReveals = [9]
      await load(s)
      await reveal.waitFor()
      assert.equal(await reveal.locator('.reveal-portrait .figure').evaluate(el => getComputedStyle(el).animationName), 'none')
      await audit(`${lang}/reveal`)
      await tap('revealLater')
      await reveal.waitFor({ state: 'detached' })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await at('home')
      assert.deepEqual((await read()).pendingHeroReveals, [])
      await tap('new')
      await at('choose')
      for (const id of alchemists.keys()) {
        if (id) await tap('hero', id)
        const size = (await page.locator('.hero-rule').boundingBox())!
        assert(size.width >= 140 && size.height >= 140)
        await audit(`${lang}/card/${id}`)
      }
    }

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('about:blank')
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas width="390" height="844"></canvas>')
    async function compose(name: string, images: string[], captions: string[]) {
      await page.locator('canvas').evaluate(async (el: HTMLCanvasElement, args) => {
        const ctx = el.getContext('2d')!
        const gradient = ctx.createLinearGradient(0, 0, 0, 844)
        gradient.addColorStop(0, '#253846')
        gradient.addColorStop(1, '#15202d')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, 390, 844)
        const loaded = await Promise.all(args.images.map(async data => {
          const img = new Image()
          img.src = 'data:image/png;base64,' + data
          await img.decode()
          return img
        }))
        ctx.fillStyle = '#ffe6ab'
        ctx.textAlign = 'center'
        if (loaded.length === 1) {
          ctx.font = '700 24px sans-serif'
          ctx.fillText('Gardener', 195, 320)
          ctx.drawImage(loaded[0], 15, 368, 360, 120)
          ctx.font = '600 18px sans-serif'
          args.captions.forEach((caption, i) => ctx.fillText(caption, 75 + i * 120, 526))
        } else {
          loaded.forEach((img, i) => {
            const x = 12 + i % 2 * 187, y = 12 + Math.floor(i / 2) * 165
            const ratio = Math.min(179 / img.width, 125 / img.height)
            ctx.fillStyle = '#392f38'
            ctx.strokeStyle = '#a37d58'
            ctx.beginPath()
            ctx.roundRect(x, y, 179, 155, 9)
            ctx.fill()
            ctx.stroke()
            ctx.drawImage(img, x + (179 - img.width * ratio) / 2, y + (129 - img.height * ratio) / 2, img.width * ratio, img.height * ratio)
            ctx.font = '600 14px sans-serif'
            ctx.fillStyle = '#ffe6ab'
            ctx.fillText(args.captions[i], x + 90, y + 145)
          })
        }
      }, { images, captions })
      await shot(name)
    }
    await compose('r21b-gardener-stages', [growthCrop.toString('base64')], ['Sprout', 'Bud', 'Bloom'])
    await compose('r21b-select-all', cards, heroText.map(hero => hero[1]))
    const moods = ['idle', 'combo', 'cheer', 'tense', 'victory'] as const
    const font = readFileSync('public/fonts/ui-medium.woff2').toString('base64')
    await page.setContent(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
      @font-face{font-family:Plate;src:url('data:font/woff2;base64,${font}')}*{box-sizing:border-box}
      body{margin:0;padding:24px;background:#192833;color:#f0d6a1;font:14px Plate,sans-serif}
      main{display:grid;grid-template-columns:1fr 1fr;gap:14px;text-align:center}
      header{font-size:21px;padding:6px 0 14px}section{display:grid;grid-template-rows:repeat(5,132px);gap:12px}
      figure{margin:0;border:1px solid #8e7860;border-radius:12px;background:radial-gradient(#4d5960,#252e3b)}
      figure svg{display:block;margin:auto}
      </style>${plateDefs}<main>${[8, 9].map(id => `<div><header>${heroText[id][1]}</header><section>${moods.map(
        mood => `<figure>${newFigure(id, 110, mood)}<figcaption>${mood}</figcaption></figure>`,
      ).join('')}</section></div>`).join('')}</main></html>`)
    await shot('expressions')
    assert.deepEqual(errors, [])
    mkdirSync('docs/audit', { recursive: true })
    writeFileSync('docs/audit/r21b-alchemists.json', JSON.stringify({ checked, layouts, errors }, null, 2) + '\n')
    console.log(layouts.length + ' R09 screen states, zero required layout findings and console errors.')
  } finally {
    await context.close()
  }
} finally {
  server.close()
}
