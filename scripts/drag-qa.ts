import assert from 'node:assert/strict'
import type { CDPSession, Page } from 'playwright-core'
import { chooseNode, newRun } from '../src/core/game'
import type { Run } from '../src/core/model'
import { grant } from '../src/core/shop'

export function dragFixture() {
  const run = newRun(741)
  chooseNode(run, run.route.rows[0].indexOf('small'))
  run.phase = 'play'
  run.gold = 19
  run.steps = 14
  run.relics = [grant(15)]
  run.score = 86
  run.tray[0] = { id: 0, shape: 0, spin: 0, element: 1 }
  for (let i = 1; i < 8; i++) run.board[i] = { element: 1, piece: 1, born: 0 }
  for (const [e, cells] of [
    [0, [17, 18, 25]],
    [2, [44, 45, 52, 53]],
    [3, [39, 47, 55]],
    [1, [56, 57]],
  ] as const)
    for (const i of cells) run.board[i] = { element: e, piece: 2, born: 0 }
  return run
}

export async function measureDrag(
  page: Page,
  cdp: CDPSession,
  run: Run,
  load: (run: Run, reduced: boolean) => Promise<void>,
) {
  // Compare the same drag with and without the composited background.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  try {
    for (const reduced of [false, true]) {
      await load(run, reduced)
      const animated = await page
        .locator('.panorama')
        .evaluate((el) => getComputedStyle(el).animationName !== 'none')
      assert.equal(animated, !reduced)
      const t = (await page.locator('[data-tile="0"]').boundingBox())!
      const b = (await page.locator('#board').boundingBox())!
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.8)
      assert(await page.locator('.ghost').isVisible())
      const samples = page.evaluate<number[]>(`new Promise(resolve=>{
      const intervals = []
      let last = 0
      function tick(time) {
        if (last) intervals.push(time-last)
        last = time
        if (intervals.length === 120) resolve(intervals)
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })`)
      for (let i = 0; i < 6; i++)
        await page.mouse.move(b.x + b.width * (i % 2 ? 0.1 : 0.9), b.y + b.height * (0.5 + 0.05 * i), {
          steps: 24,
        })
      const times = (await samples).sort((a, b) => a - b)
      console.log(
        '4x CPU drag (%s), 120 frames: median=%s ms, p95=%s ms, >50ms=%d',
        reduced ? 'static' : 'animated',
        times[59].toFixed(1),
        times[113].toFixed(1),
        times.filter((n) => n > 50).length,
      )
      await page.mouse.up()
      assert(Number(times[59].toFixed(1)) <= 16.7 && Number(times[113].toFixed(1)) <= 16.8, 'Drag regression')
    }
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  }
}
