import assert from 'node:assert/strict'
import { localBrowser } from './mode-browser'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, missionGoals, sync, visit, type Save } from '../src/core/profile'

const worker = process.argv.includes('--worker-1') ? 1 : 2
const { context, page, url } = await localBrowser(worker, Number(process.env.QA_PORT ?? 4398))
try {
  page.setDefaultTimeout(9000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const act = (key: string, n?: number) =>
    page.locator('[data-act="' + key + '"]' + (n === undefined ? '' : '[data-n="' + n + '"]')).last()
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
  const shot = (name: string) => page.screenshot({ path: 'docs/screenshots/r07-' + name + '.png' })
  await page.addInitScript(() => {
    if (location.hash.startsWith('#qa=')) {
      localStorage.clear()
      localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(4)))
      history.replaceState(null, '', location.pathname)
    }
  })
  async function load(s: Save) {
    await page.goto('about:blank')
    await page.goto(url + '/#qa=' + encodeURIComponent(JSON.stringify(s)))
  }
  async function placeOne() {
    await page.locator('[data-tile="0"]').tap()
    const box = await page.locator('#board').boundingBox()
    assert(box)
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + box.width / 16, box.y + box.height / 16)
  }
  const s = fresh()
  s.profile.tutorial = true
  s.profile.settings.speed = 4
  s.profile.tips = ['shop', 'hud']
  const r = (s.run = newRun(702, 'smith', 2))
  await load(s)
  await act('resume').tap()
  const col = r.route.rows[0].indexOf('small')
  const node = act('focusNode', col),
    bounds = await node.boundingBox()
  assert(bounds)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.getByRole('dialog').waitFor()
  await page.mouse.up()
  assert.deepEqual((await read()).run!.route.path, [])
  await act('close').tap()
  await node.tap()
  await page.locator('.round-banner').tap()
  assert.equal((await read()).run!.phase, 'play')
  assert.equal(await page.locator('.round-banner').count(), 0)
  chooseNode(r, col)
  r.phase = 'play'
  r.steps = 1
  r.target = 10000
  r.tray = [{ id: 0, shape: 0, element: 0, spin: 0 }, null, null]
  r.board.fill(null)
  r.placements = 10
  sync(s)
  s.visits.awaitingFirstMap = true
  s.profile.mastery[1] = 8
  s.profile.daily.progress[0] = missionGoals(s.profile.daily.day)[0] - 1
  await load(s)
  await act('resume').tap()
  await placeOne()
  await page.locator('.v-end .goal-card').first().waitFor()
  await shot('next-goals')
  assert.equal(await page.locator('.goal-card progress').count(), 2)
  await page.setViewportSize({ width: 360, height: 640 })
  const retry = await act('retry').boundingBox()
  const goals = await page.locator('.next-goals').boundingBox()
  assert(retry && goals && goals.y + goals.height <= retry.y && retry.y + retry.height <= 640)
  await act('retry').tap()
  const replay = await read()
  const again = replay.run!
  assert.equal(again.hero, 'smith')
  assert.equal(again.heat, 2)
  assert.equal(again.phase, 'play')
  assert.equal(again.route.rows[0][again.route.path[0]], 'small')
  await page.setViewportSize({ width: 390, height: 844 })
  // Losing the opening pot must not consume the first-map lesson, even across a reload.
  again.target = 1
  await load(replay)
  await act('resume').tap()
  await placeOne()
  await act('continueClear').tap()
  await act('next').tap()
  await page.locator('.route-guide').waitFor()
  await page.locator('.atlas-node.open').first().tap()
  assert.equal((await read()).visits.awaitingFirstMap, false)

  const nearMission = fresh()
  const missionRun = (nearMission.run = newRun(265))
  chooseNode(missionRun, missionRun.route.rows[0].indexOf('small'))
  missionRun.phase = 'play'
  missionRun.target = 10000
  missionRun.tray = [{ id: 0, shape: 0, element: 0, spin: 0 }, null, null]
  for (let x = 1; x < 8; x++) missionRun.board[x] = { element: 0, piece: -1, born: 0 }
  nearMission.profile.achievements = Array.from({ length: 27 }, (_, id) => id)
  const goal = missionGoals(nearMission.profile.daily.day)[0]
  nearMission.profile.daily.progress[0] = goal - 1
  await load(nearMission)
  await act('resume').tap()
  await placeOne()
  await page.locator('#milestone', { hasText: '累計消除 ' + goal }).waitFor()
  assert.equal((await read()).profile.daily.progress[0], goal)
  assert.equal(await page.getByRole('dialog').count(), 0)

  // The desktop runner supplies the platform event. It cannot open an Android OS installer.
  const dev = await context.newCDPSession(page)
  try {
    await dev.send('Emulation.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
    })
    const user = fresh()
    await load(user)
    for (let i = 0; i < 2; i++) await page.reload()
    assert.equal((await read()).visits.opens, 3)
    const androidEvent = () =>
      page.evaluate(`(() => {
      const e = Object.assign(new Event('beforeinstallprompt', {cancelable:true}), {
        prompt: async () => { document.body.dataset.installCalls = '1' },
        userChoice: Promise.resolve({outcome:'dismissed'}),
      })
      window.dispatchEvent(e)
      return e.defaultPrevented
    })()`)
    assert(await androidEvent())
    await page.locator('.install-art').waitFor()
    await shot('install-android')
    await act('install').tap()
    assert.equal(await page.locator('body').getAttribute('data-install-calls'), '1')
    await page.reload()
    await androidEvent()
    assert.equal(await page.locator('.install-art').count(), 0)

    await dev.send('Emulation.setUserAgentOverride', {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
    })
    const keeperSave = fresh()
    const keeper = (keeperSave.run = newRun(186))
    keeper.route.path = [keeper.route.rows[0].indexOf('small'), 1]
    chooseNode(keeper, 0)
    keeper.target = 1
    keeper.phase = 'play'
    keeper.board.fill(null)
    keeper.tray = [{ id: 0, shape: 0, element: 0, spin: 0 }, null, null]
    // A stone or picky keeper could block this move. Use the ordinary mirror rule.
    keeper.boss = 'mirror'
    keeperSave.profile.achievements = Array.from({ length: 27 }, (_, id) => id)
    await load(keeperSave)
    await act('resume').tap()
    await placeOne()
    await page.locator('.v-clear').waitFor()
    await page.locator('.install-art').waitFor()
    assert.equal((await read()).visits.opens, 1)
    assert((await read()).visits.firstLayer)
    await shot('install-ios')
    await act('close').first().tap()
    await page.reload()
    assert.equal(await page.locator('.install-art').count(), 0)
    const visitor = fresh()
    visit(visitor)
    visitor.visits.opens = 2
    visitor.visits.lastActive = Date.now() - 9 * 3_600_000
    visitor.profile.daily.progress[0] = missionGoals(visitor.profile.daily.day)[0]
    await load(visitor)
    assert((await page.locator('.welcome-back > [role=img]').getAttribute('aria-label'))?.includes('可領 5 星砂'))
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.welcome-back')!).opacity === '1')
    await shot('welcome')
    assert.equal(await page.locator('.install-art').count(), 0)
    assert.equal((await read()).profile.sand, visitor.profile.sand)
    await page.locator('.install-art').waitFor()
    await act('close').tap()
    await page.reload()
    assert.equal(await page.locator('.welcome-back').count(), 0)
  } finally {
    await dev.detach()
  }
  assert.deepEqual(errors, [])
  console.log(
    'Passed node hold/tap, round dismissal, goals, retry, third open, first keeper, install cooldown and return rewards. 0 browser errors.',
  )
} finally {
  await context.close()
}
