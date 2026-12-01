import assert from 'node:assert/strict'
import { localBrowser } from './mode-browser'
import type { Save } from '../src/core/profile'
import { form } from '../src/core/shapes'

// Run against the build under test. --before follows the R06 confirmation screens.
const before = process.argv.includes('--before')
const { context, page, url } = await localBrowser(1, Number(process.env.QA_PORT ?? 4398))
try {
  const clicks: string[] = [],
    errors: string[] = []
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const act = (name: string) => page.locator('[data-act="' + name + '"]').last()
  async function tap(name: string, button = act(name)) {
    await button.tap()
    clicks.push(name)
  }
  const shot = (name: string) => page.screenshot({ path: 'docs/screenshots/r07-' + name + '.png' })
  await page.goto(url)
  const screens = await page.evaluateHandle(() => {
    const history: string[] = ['home']
    new MutationObserver(() => {
      const state = document.querySelector('[role="dialog"]')
        ? 'dialog'
        : document.querySelector('#screen')!.className.match(/\bv-([a-z]+)/)?.[1]
      if (state && history.at(-1) !== state) history.push(state)
    }).observe(document.querySelector('.shell')!, {
      attributes: true,
      attributeFilter: ['class'],
      childList: true,
      subtree: true,
    })
    return history
  })
  await tap('new')
  for (const [step, x, y] of [
    [1, 6, 5],
    [2, 3, 2],
    [3, 6, 5],
  ]) {
    await page.locator('.gamebar b', { hasText: step + ' / 3' }).waitFor()
    await page.locator('[data-tile="0"]').tap()
    const box = await page.locator('#board').boundingBox()
    assert(box)
    for (let i = 0; i < 2; i++)
      await page.touchscreen.tap(box.x + ((x + 0.5) * box.width) / 8, box.y + ((y + 0.5) * box.height) / 8)
  }
  if (before) {
    await tap('start')
    const col = await page.evaluate(() =>
      (JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save).run!.route.rows[0].indexOf('small'),
    )
    await tap('focusNode', page.locator('[data-act="focusNode"][data-n="' + col + '"]'))
    await tap('travel')
    await tap('enter')
    await tap('gotIt', page.getByRole('button', { name: '知道了' }))
  } else {
    await page.locator('.departure').waitFor()
    await shot('departure')
    await page.locator('.round-banner').waitFor()
    await shot('round-banner')
  }
  const tray = page.locator('.v-play [data-tile="0"]')
  await tray.tap()
  assert.equal(await tray.getAttribute('aria-pressed'), 'true')
  console.log(
    JSON.stringify({ clicks, afterTutorial: clicks.length - 1, screens: await screens.jsonValue(), errors }),
  )
  if (!before) {
    await tray.tap()
    await page.locator('.round-banner').waitFor({ state: 'detached' })
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    const r = (await saved()).run!
    assert.equal(r.hero, 'apprentice')
    assert.equal(r.route.rows[0][r.route.path[0]], 'small')
    for (const [width, height] of [
      [360, 640],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      const horizon = await page.locator('.horizon').boundingBox()
      const board = await page.locator('#board').boundingBox()
      assert(horizon && board)
      assert(Math.abs(horizon.height - (width === 360 ? 60 : 90)) < 1)
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollHeight === innerHeight &&
            document.documentElement.scrollWidth === innerWidth,
        ),
      )
      await shot('play-' + width + 'x' + height)
      console.log({ width, height, horizon: horizon.height, board: board.width })
    }
    const box = await page.locator('#board').boundingBox(),
      tile = await tray.boundingBox()
    assert(tile && box)
    const shape = form(r.tray[0]!)
    await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2)
    await page.mouse.down()
    await page.mouse.move(
      box.x + ((1 + shape.w / 2) * box.width) / 8,
      box.y + ((1 + shape.h + 1.5) * box.height) / 8,
      { steps: 8 },
    )
    await page.mouse.up()
    await page.locator('#milestone:not(:empty)').waitFor()
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#milestone')!).opacity === '1')
    await shot('achievement')
    assert.equal((await saved()).run!.placements, 1)
    assert((await saved()).profile.achievements.includes(0))
  }
  assert.deepEqual(errors, [])
} finally {
  await context.close()
}
