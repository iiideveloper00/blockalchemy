import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const port = 4531
const server = await auditServer(false, port)
try {
  const { context, page, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1, port)
  try {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      const hash = location.hash.slice(1)
      if (!hash.startsWith('save=')) return
      localStorage.clear()
      localStorage.setItem('blockalchemy.save', decodeURIComponent(hash.slice(5)))
      history.replaceState(null, '', '/')
    })
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass:true })
    const shapes = [
      ['1', 0, []], ['2x1', 1, []], ['1x2', 2, []], ['3x1', 3, []], ['1x3', 4, []],
      ['L', 5, [[63], [56]]], ['T', 12, [[56, 63], [0, 56]]], ['2x2', 13, []],
    ] as const
    const canvas = page.locator('#board')
    const pixels = () => canvas.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext('2d')!
      const width = el.width / 8
      return Array.from({length:64}, (_,i) => Array.from(ctx.getImageData(
        Math.floor((i % 8 + .5) * width), Math.floor(((i >> 3) + .5) * width), 1, 1).data).join(','))
    })
    const rows = []
    for (const [name, shape, gaps] of shapes) for (const spin of [0, 1]) {
      const row = {shape:name, spin, hits: [] as {hit:number; cells:number[]; placed:number[]}[]}
      for (const hit of [0,7,56,63,36]) {
        const s = fresh()
        s.profile.tutorial = true
        Object.assign(s.profile.settings, { speed:4, reducedMotion:true, marks:false, music:0, sound:0 })
        const r = s.run = newRun(741)
        assert(chooseNode(r, r.route.rows[0].indexOf('small')))
        r.phase = 'play'
        r.tray = [{ id:0, shape, spin, element:1 }, null, null]
        await page.goto('about:blank')
        await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
        await page.locator('[data-act="resume"]').tap()
        await page.locator('[data-tile="0"]').tap()
        const { x,y,width,height } = (await canvas.boundingBox())!
        const px = x + (hit % 8 + .5) * width / 8
        const py = y + ((hit >> 3) + .5) * height / 8
        const before = await pixels()
        await page.touchscreen.tap(px,py)
        const cells = (await pixels()).flatMap((p,i) => p === before[i] ? [] : [i])
        const impossible = gaps[spin]?.some(gap=>gap===hit)
        if (impossible) assert.deepEqual(cells, [], name + '/' + spin + '/' + hit)
        else assert(cells.includes(hit), name + '/' + spin + '/' + hit + ': ' + cells)
        if (shape === 5 && spin === 1 && hit === 36) {
          await canvas.evaluate((el, hit) => {
            const box = el.getBoundingClientRect()
            const mark = document.createElement('div')
            mark.style.cssText = 'position:fixed;border:3px solid #fff283;pointer-events:none;border-radius:7px;z-index:90;box-sizing:border-box;'
            Object.assign(mark.style, {
              left: (box.left + (hit % 8) * box.width / 8) + 'px',
              top: (box.top + (hit >> 3) * box.height / 8) + 'px',
              width: box.width / 8 + 'px', height: box.height / 8 + 'px',
            })
            document.body.append(mark)
          },hit)
          await page.screenshot({path:'docs/screenshots/r20-tap.png'})
        }
        await page.touchscreen.tap(px,py)
        if (!impossible) await page.waitForFunction(() => JSON.parse(localStorage.getItem('blockalchemy.save')!).run.turn === 1)
        const placed = await page.evaluate(() => {
          const save: Save = JSON.parse(localStorage.getItem('blockalchemy.save')!)
          return save.run!.board.flatMap((gem,i)=>gem ? [i] : [])
        })
        assert.deepEqual(placed,cells,name + '/' + spin + '/' + hit)
        row.hits.push({hit,cells,placed})
      }
      rows.push(row)
      console.log(name, spin, row.hits.map(e=>e.cells))
    }
    await page.waitForTimeout(400)
    await page.locator('[data-act="pause"]').tap()
    const pause = page.getByRole('dialog')
    const keys = pause.locator('.pause-key')
    assert.equal(await keys.count(), 3)
    const play = keys.first()
    const label = await play.getAttribute('aria-label')
    assert(label)
    const box = (await play.boundingBox())!
    await dev.send('Input.dispatchTouchEvent', {
      type:'touchStart', touchPoints:[{x:box.x + box.width/2, y:box.y + box.height/2}],
    })
    await page.locator('.hold-label').waitFor()
    assert.equal(await page.locator('.hold-label').textContent(), label)
    await dev.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
    assert(await pause.isVisible())
    await pause.locator('[data-act="pauseSave"]').tap()
    await pause.getByText('進度已儲存，可隨時續玩。', {exact:true}).waitFor()
    await pause.locator('[data-act="close"]').tap()
    await play.tap()
    await pause.waitFor({state:'detached'})
    writeFileSync('docs/audit/r20-tap.json',JSON.stringify(rows,null,2)+'\n')
    assert.deepEqual(errors, [])
  } finally { await context.close() }
} finally { server.close() }
