import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export async function localBrowser(worker: 1 | 2, port: number, deviceScaleFactor = 1) {
  const root = resolve('E:/claude_1000/遊戲/blockalchemy')
  assert.equal(resolve('.').toLowerCase(), root.toLowerCase())
  const temp = resolve(root, '.qa/browser-temp')
  mkdirSync(temp, { recursive: true })
  process.env.TEMP = process.env.TMP = process.env.TMPDIR = temp
  const context = await chromium.launchPersistentContext(
    resolve(root, '.chrome-profiles', 'worker-' + worker),
    {
      executablePath:
        process.env.BLOCKALCHEMY_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor,
      args: ['--disable-background-networking', '--disable-component-update', '--disable-breakpad', '--disable-crash-reporter', '--no-first-run'],
    },
  )
  const url = 'http://127.0.0.1:' + port
  try {
    const page = context.pages()[0] ?? (await context.newPage())
    await page.goto('about:blank')
    const session = await context.newCDPSession(page)
    try {
      // Only the local QA origin is reset. The persistent browser profile is always reused.
      await session.send('Storage.clearDataForOrigin', {
        origin: url,
        storageTypes: 'local_storage,service_workers,cache_storage',
      })
    } finally {
      await session.detach()
    }
    return { context, url, page }
  } catch (error) {
    await context.close()
    throw error
  }
}
