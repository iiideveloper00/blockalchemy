import assert from 'node:assert/strict'
import winter from '../src/core/events/solstice/schedule.json'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { replayTrial } from '../src/core/modes'
import { fresh, type Save } from '../src/core/profile'
import { eventTrials } from './event-data'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'

const server = await auditServer(false, 4499)
try {
  const { context, page, url } = await localBrowser(1, 4499)
  try {
    const action = (name: string) => page.locator('[data-act="' + name + '"]').first()
    page.setDefaultTimeout(5000)
    const session = await context.newCDPSession(page)
    await session.send('Network.setBypassServiceWorker', { bypass: true })
    await page.clock.install({ time: new Date(winter.start) })
    const save = fresh('2026-12-15')
    save.profile.tutorial = true
    await page.addInitScript(raw => {
      if (!localStorage.getItem('blockalchemy.save')) localStorage.setItem('blockalchemy.save', raw)
    }, JSON.stringify(save))
    let offline = true, requests = 0
    await page.route('**/assets/program-*', async route => {
      requests++
      if (offline) await route.abort()
      else await route.continue()
    })
    await page.goto(url)
    await action('settings').click()
    await action('back').click()
    await action('festival').click()
    await page.locator('#toast.show').waitFor()
    assert(await action('settings').isVisible())
    const failedRequests = requests
    assert(failedRequests > 0)
    offline = false
    await action('festival').click()
    await action('feast-shop').waitFor()
    assert(requests > failedRequests)
    console.log('PASS workshop remains usable and retries the festival program')

    const trial = eventTrials(winter)[0]
    const invite = encodeChallenge(fromResult(replayTrial(trial, trial.solution), '冬星', 0, { id: trial.id, moves: trial.solution }))
    async function finishWinterTrial() {
      await page.locator('[data-tile="0"]').click()
      const board = (await page.locator('#board').boundingBox())!
      const cell = trial.solution[0]
      const x = board.x + (cell % 8 + 0.5) * board.width / 8
      const y = board.y + (Math.floor(cell / 8) + 0.5) * board.height / 8
      await page.mouse.click(x, y)
      await page.mouse.click(x, y)
    }
    await page.clock.setSystemTime(Date.parse(winter.end) - 60000)
    await action('feast-map').click()
    await action('openTrial').click()
    await finishWinterTrial()
    await page.locator('.trial-verdict').waitFor()
    assert(await action('trialReset').isVisible())
    await page.clock.fastForward(60001)
    await action('trialReset').waitFor({ state: 'detached' })
    assert.equal(await action('openTrial').count(), 0)
    await action('trials').click()
    await page.locator('.v-festival').waitFor()
    console.log('PASS open trial result removes retry at festival closing time')

    await page.clock.setSystemTime(new Date(winter.end))
    await page.goto(url + '/#c=' + invite)
    await action('acceptDuel').click()
    await finishWinterTrial()
    await page.locator('.duel-verdict').waitFor()
    await action('trialReset').click()
    await page.locator('.trial-ghost').waitFor()
    const attempt = await page.evaluate(() => (JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save).modes.trial)
    assert.deepEqual(attempt, { id: trial.id, moves: [], opponent: invite })
    console.log('PASS completed friend trial starts a fresh attempt after the festival ends')
  } finally { await context.close() }
} finally { server.close() }
