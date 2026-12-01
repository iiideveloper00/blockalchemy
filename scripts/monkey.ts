import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { localBrowser } from './mode-browser'
import { pick, random } from '../src/core/model'

const worker = process.argv.includes('--worker-1') ? 1 : 2
const { context, url, page } = await localBrowser(worker, 4406)
const dice = { rng: 602601 }
const errors: string[] = [],
  screens = new Set<string>(),
  stalls: string[] = []
const counts = { taps: 0, drags: 0, reloads: 0, offline: 0, transitions: 0 }
try {
  page.setDefaultTimeout(12000)
  page.setDefaultNavigationTimeout(20000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('crash', () => {
    stalls.push('Chrome renderer crashed')
    void context.close()
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(url)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const started = performance.now(),
    minutes = 10
  let lastChange = started,
    fingerprint = '',
    nextReload = started + 22_000,
    online = true,
    cycle = 0
  let activity = 'startup'
  const heartbeat = setInterval(
    () => console.log(Math.floor((performance.now() - started) / 1000) + 's', activity, counts),
    30000,
  )
  const watchdog = setInterval(() => {
    if (performance.now() - lastChange > 30000 && !stalls.length) {
      stalls.push(activity + ': no response for 30s')
      void context.close()
    }
  }, 1000)
  const inspect = () =>
    page.evaluate(() => {
      const scope = document.querySelector('#overlay [role="dialog"]') || document.querySelector('#screen')!
      const boxes = [...scope.querySelectorAll<HTMLElement>('button:not(:disabled),#board')].flatMap((b) => {
        const r = b.getBoundingClientRect(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        return r.width > 0 && r.height > 0 && b.contains(document.elementFromPoint(x, y))
          ? [
              {
                act: b.dataset.act || (b.dataset.tile === undefined ? 'board' : 'tile'),
                x,
                y,
                w: r.width,
                h: r.height,
              },
            ]
          : []
      })
      return {
        screen: document.querySelector('#screen')!.className,
        modal: scope.getAttribute('role') === 'dialog',
        fingerprint: scope.textContent?.slice(0, 550) + localStorage.getItem('blockalchemy.save'),
        boxes,
      }
    })
  try {
    while (performance.now() - started < minutes * 60_000) {
      const state = await inspect().catch(async (error: unknown) => {
        if (!String(error).includes('Execution context was destroyed')) throw error
        // An activated PWA update can navigate again after DOMContentLoaded.
        await page.locator('#screen button').first().waitFor()
        return inspect()
      })
      screens.add(state.screen)
      activity = state.screen
      if (state.screen.endsWith('v-departure')) {
        await page.locator('.departure').waitFor({state: 'detached', timeout: 3000})
        continue
      }
      if (!state.boxes.length || page.isClosed()) {
        stalls.push(state.screen + ': no controls')
        break
      }
      if (state.fingerprint !== fingerprint) {
        lastChange = performance.now()
        fingerprint = state.fingerprint
        counts.transitions++
      }
      if (performance.now() - lastChange > 20_000) {
        stalls.push(state.screen + ': no response for 20s')
        break
      }
      if (performance.now() >= nextReload) {
        activity += ' reload'
        online = !online
        await context.setOffline(!online)
        if (!online) counts.offline++
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.locator('.studio').waitFor()
        counts.reloads++
        nextReload = performance.now() + 22_000
        continue
      }
      const find = (a: string) => state.boxes.filter((b) => b.act === a)
      const tiles = find('tile'),
        board = find('board')[0],
        roll = random(dice)
      if (board && tiles.length && roll < 0.6) {
        const t = pick(dice, tiles),
          x = board.x + (random(dice) - 0.5) * board.w * 0.95,
          y = board.y + (random(dice) - 0.5) * board.h * 0.95
        if (roll < 0.32) {
          await page.mouse.move(t.x, t.y)
          await page.mouse.down()
          await page.mouse.move(x, y, { steps: 6 })
          await page.mouse.up()
          counts.drags++
        } else {
          await page.touchscreen.tap(t.x, t.y)
          await page.touchscreen.tap(x, y)
          await page.touchscreen.tap(x, y)
          counts.taps += 3
        }
      } else {
        let pool = state.boxes.filter((b) => b.act !== 'board')
        if (state.screen.endsWith('v-home') && !state.modal && random(dice) < 0.86) {
          const wanted = ['trials', 'zen', 'resume', 'daily', 'new', 'settings', 'codex'][cycle++ % 7]
          pool = find(wanted).length ? find(wanted) : find('new')
        } else if (random(dice) < 0.7) {
          const progress = pool.filter((b) =>
            [
              'skip',
              'start',
              'enter',
              'travel',
              'focusNode',
              'openTrial',
              'nextTrial',
              'trialHint',
              'close',
              'replace',
              'next',
              'gift',
              'acceptClear',
            ].includes(b.act),
          )
          if (progress.length) pool = progress
        }
        if (!pool.length) {
          stalls.push(state.screen + ': no actionable control')
          break
        }
        const b = pick(dice, pool)
        activity += ' ' + b.act
        await page.touchscreen.tap(b.x, b.y)
        counts.taps++
      }
      if (errors.length) break
      await page.waitForTimeout(95)
    }
  } catch (error) {
    stalls.push(activity + ': ' + String(error).slice(0, 200))
  } finally {
    clearInterval(heartbeat)
    clearInterval(watchdog)
  }
  if ((errors.length || stalls.length) && !page.isClosed())
    await page.screenshot({ path: '.qa/r06-monkey-stop.png', timeout: 3000 }).catch(() => {})
  const seconds = (performance.now() - started) / 1000
  const report = `# 瀏覽器隨機操作

正式版、390×844、種子 602601、固定 worker-${worker}。每 22 秒交替連線與離線並重新整理。每一輪以實際命中測試挑選可見控制項，監測頁面例外、主控台錯誤、無可操作元件及連續 20 秒無回應。

| 指標 | 結果 |
| --- | ---: |
| 連續操作秒數 | ${seconds.toFixed(2)} |
| 觸控點擊／拖曳 | ${counts.taps}／${counts.drags} |
| 重新整理／離線重載 | ${counts.reloads}／${counts.offline} |
| 畫面或存檔發生變化 | ${counts.transitions} |
| 主控台與頁面例外 | ${errors.length} |
| 卡住畫面 | ${stalls.length} |

造訪畫面：${[...screens]
    .map((s) => s.replace('view v-', ''))
    .sort()
    .join('、')}。
`
  writeFileSync('monkey-report.md', report + errors.concat(stalls).join('\n'))
  console.log(report, errors, stalls)
  assert.deepEqual(errors, [])
  assert.deepEqual(stalls, [])
  assert(seconds >= 600 && counts.drags > 0 && counts.offline > 0 && screens.size >= 10)
} finally {
  await context.close()
}
