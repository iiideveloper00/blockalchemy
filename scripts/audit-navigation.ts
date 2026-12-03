import assert from 'node:assert/strict'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { auditServer } from './audit-server'
import { localBrowser } from './mode-browser'
import { chooseNode, newRun, resolveRound } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { type NodeKind, type Run } from '../src/core/model'
import { bestMove } from '../src/core/ai'
import { form } from '../src/core/shapes'
import { trialCatalog } from '../src/core/trialCatalog'

const port = 4493
const server = await auditServer(false,port)
try {
  const { context, page: first, url } = await localBrowser(process.env.QA_WORKER === '2' ? 2 : 1,port)
  let page = first
  try {
    const day = '2026-12-02'
    await page.clock.setFixedTime(new Date(day + 'T12:00:00+08:00'))
    const errors: string[] = [], checked: string[] = []
    function watch(p: Page) {
      p.setDefaultTimeout(6500)
      p.setDefaultNavigationTimeout(30000)
      p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
      p.on('pageerror', e => errors.push(e.message))
    }
    watch(page)
    await context.addInitScript('window.__name = fn => fn')
    await context.addInitScript(() => {
      const twa = location.search === '?src=twa'
      Object.defineProperty(navigator, 'canShare', { value: twa ? () => sessionStorage.getItem('qa-native-share') === 'ready' : undefined })
      if (twa) Object.defineProperty(navigator, 'share', { value: async (data: ShareData) => {
        if (data.files?.[0]?.type === 'image/png') sessionStorage.setItem('qa-native-share', 'sent')
      } })
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save',decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null,'',location.pathname + location.search)
      }
      if (location.search === '?src=twa' || location.search === '?src=browser') {
        Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0 Mobile Safari/537.36' })
        Object.defineProperty(document, 'referrer', { value: 'android-app://io.github.iiideveloper00.blockalchemy' })
      }
    })
    const tap = (a: string, n?: number) => page.locator('[data-act="'+a+'"]'+(n===undefined?'':'[data-n="'+n+'"]')).last().tap()
    const at = async (view: string) => {
      try { await page.locator('.v-'+view).waitFor() }
      catch(error) { throw new Error('Expected '+view+', got '+await page.locator('body').innerText()+' '+JSON.stringify(errors),{cause:error}) }
    }
    const sheet = () => page.getByRole('dialog').waitFor()
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    function save(r: Run | null = null) {
      const s=fresh(day)
      s.profile.tutorial=true
      s.profile.tips=['shop','hud','route','boss','potion']
      s.profile.settings.speed=4
      s.profile.settings.music=s.profile.settings.sound=0
      s.run=r
      return s
    }
    async function load(s: Save) {
      await page.goto('about:blank')
      await page.goto(url+'/#save='+encodeURIComponent(JSON.stringify(s)))
      await at('home')
    }
    async function back(label: string, view: string, dialog=false) {
      await page.goBack({waitUntil:'commit'})
      await at(view)
      if(dialog) await sheet()
      else await page.getByRole('dialog').waitFor({state:'detached'})
      assert.equal(new URL(page.url()).origin,url)
      console.log('Back OK',label)
      checked.push(label)
    }
    function node(kind: NodeKind) {
      const r=newRun(741)
      if(kind==='boss') {r.route.path=[1,1];r.order[0]='mist'}
      else r.route.rows[0][0]=kind
      assert(chooseNode(r,0))
      return r
    }
    // Reproduce a first tap followed by Back while the controller is still in flight.
    const initial = await context.newCDPSession(page)
    await initial.send('Network.setBypassServiceWorker',{bypass:true})
    let release!: () => void
    const resumed = new Promise<void>(done => { release = done })
    await page.route('**/assets/main-*.js', async route => { await resumed; await route.continue() })
    try {
      await load(save()); await tap('settings')
      await page.waitForFunction(()=>history.state?.blockalchemy==='inside')
      await back('首次操作載入中取消','home')
    } finally { release() }
    await page.unrouteAll({behavior:'wait'})
    await initial.send('Network.setBypassServiceWorker',{bypass:false})
    await initial.detach()
    // The deferred action must still be cancelled after the response finishes.
    await page.waitForLoadState('networkidle'); await at('home')
    for(const a of ['looks','road','tasks','codex','awards','stats','settings','new','trials']) {
      await tap(a)
      await at(a==='new'?'choose':a)
      await back(a,'home')
    }
    await tap('looks'); await tap('lookFocus',4); await tap('wearLook')
    await at('road'); await back('外觀的星路來源','looks'); await back('外觀來源返回工坊','home')
    await tap('weekly'); await tap('stamp',3); await back('星章詳情','home',true)
    await back('本週異變','home')
    await tap('trials'); await tap('chapterNext'); await tap('openTrial',10); await at('trial')
    await back('試煉遊玩','trial',true); await tap('trials'); await at('trials')
    assert((await page.locator('.chapter-turn').innerText()).includes('2 / 9'))
    await back('試煉章節','home')
    const completed = save()
    completed.modes.trial = {id:10,moves:[...trialCatalog[10].solution]}
    await load(completed);await tap('trials')
    if ((await page.locator('.chapter-turn').innerText()).includes('1 / 9')) await tap('chapterNext')
    await tap('openTrial',10)
    await page.locator('.trial-verdict').waitFor()
    await back('試煉結算回原章','trials')
    assert((await page.locator('.chapter-turn').innerText()).includes('2 / 9'))
    await back('試煉結算的星圖','home')
    await tap('zen'); await at('zen'); await back('慢煉遊玩','zen',true)
    await back('關閉慢煉暫停','zen'); await tap('home')
    await tap('settings'); await tap('learn'); await back('設定教學','tutorial',true)
    await tap('exitLesson'); await back('教學返回設定','home')
    await tap('daily'); await at('route'); await back('每日航圖','home')
    for(const kind of ['small','shop','camp','event','chest','elite','boss'] as const) {
      const r=node(kind)
      if(kind==='small') r.phase='play'
      await load(save(r)); await tap('resume')
      if(kind==='small'||kind==='shop') {
        const view=kind==='shop'?'shop':'play'
        await at(view)
        await back(view,view,true)
        await tap('settings'); await at('settings')
        await back('暫停設定 '+view,view,true)
        await back('關閉暫停 '+view,view)
        if(kind==='small') { await tap('bag'); await at('bag'); await back('方塊袋','play') }
        assert.deepEqual((await read()).run?.board,r.board)
        await page.reload()
        await tap('resume'); await at(view); await back('重載續玩 '+view,view,true); await tap('home')
      } else {
        await at(r.phase)
        await back(kind,'home')
      }
    }
    for(const result of ['clear','won','lost','reward']) {
      const r=node(result==='reward'?'elite':'small')
      if(result==='won')r.round=23
      r.score=result==='lost'?0:r.target
      r.steps=0; resolveRound(r)
      if(result!=='clear')delete r.clearPending
      await load(save(r));await tap('resume');await at(result==='won'||result==='lost'?'end':result)
      await back(result,'home')
    }
    const twaRun = node('small')
    twaRun.phase = 'lost'
    twaRun.steps = 0
    twaRun.endReason = 'steps'
    const twaSave = save(twaRun)
    twaSave.visits.firstLayer = true
    const installPrompt = () => page.evaluate(() =>
      !window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })))
    for (const mode of ['browser', 'twa']) {
      await page.goto('about:blank')
      await page.goto(url + '/?src=' + mode + '#save=' + encodeURIComponent(JSON.stringify(twaSave)))
      await at('home')
      assert(await installPrompt())
      if (mode === 'browser') await page.locator('.install-art').waitFor()
      else {
        await page.waitForFunction(() => sessionStorage.getItem('twa') === '1')
        await tap('settings'); await at('settings')
        await back('TWA settings', 'home')
        assert.equal(await page.locator('.install-art').count(), 0)
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        await page.screenshot({path:'docs/screenshots/r24-twa.png'})
        await tap('resume'); await at('end')
        await tap('share'); await page.locator('.share-print').waitFor()
        await back('TWA share', 'end')
        await page.evaluate(() => sessionStorage.setItem('qa-native-share', 'ready'))
        await tap('share')
        await page.waitForFunction(() => sessionStorage.getItem('qa-native-share') === 'sent')
        checked.push('TWA native share payload')
        await back('TWA result', 'home')
        await page.waitForFunction(() => history.state?.blockalchemy !== 'inside')
        await page.goBack({ waitUntil: 'commit' })
        assert.equal(page.url(), 'about:blank')
        checked.push('TWA home exits')
      }
    }
    await page.goto(url + '/?daily=1#save=' + encodeURIComponent(JSON.stringify(save())))
    await at('route')
    assert((await read()).run?.daily)
    checked.push('PWA daily shortcut')
    // A new document with an empty renderer/HTTP cache must be able to enter unvisited modes.
    await page.evaluate(()=>navigator.serviceWorker.ready)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    const packed=await page.evaluate(async()=>{
      const keys=await caches.keys(), cache=await caches.open(keys.find(k=>k.startsWith('blockalchemy-'))!)
      return (await cache.keys()).map(r=>new URL(r.url).pathname)
    })
    const chunks=readdirSync('dist/assets').filter(f=>f.endsWith('.js'))
    for(const file of chunks)assert(packed.includes('/assets/'+file),file)
    await page.close()
    await new Promise<void>(done => {
      server.close(() => done())
      server.closeAllConnections()
    })
    await context.setOffline(true)
    async function cold(s: Save) {
      if (!page.isClosed()) await page.close()
      page=await context.newPage();watch(page)
      const cdp=await context.newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
      await load(s)
      assert.deepEqual(await page.evaluate(()=>({online:navigator.onLine,controlled:!!navigator.serviceWorker.controller})),{online:false,controlled:true})
    }
    async function placeOne(r: Run, index: number, anchor: number, width: number) {
      const shape=form(r.tray[index]!,r.boss==='mirror')
      await page.locator('[data-tile="'+index+'"]').tap()
      const b=(await page.locator('#board').boundingBox())!
      const x=b.x+(anchor%width+shape.w/2)*b.width/width
      const y=b.y+(Math.floor(anchor/width)+shape.h/2)*b.height/width
      await page.touchscreen.tap(x,y); await page.touchscreen.tap(x,y)
    }
    for(const daily of [false,true]) {
      await cold(save()); await tap(daily?'daily':'new'); if(!daily)await tap('start')
      await at('route')
      const r=(await read()).run!
      await tap('focusNode',r.route.rows[0].indexOf('small'))
      await at('play')
      const playing=(await read()).run!, move=bestMove(playing)!
      await placeOne(playing,move.index,move.y*8+move.x,8)
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('blockalchemy.save')!).run.placements>0)
    }
    await cold(save());await tap('trials');await tap('openTrial',0);await at('trial');await tap('trialHint')
    const t=trialCatalog[0], piece=t.pieces[0], anchor=t.solution[0], width=Math.sqrt(t.pattern.length)
    const shape=form({...piece,id:0}), b=(await page.locator('#board').boundingBox())!
    for(let i=0;i<2;i++)await page.touchscreen.tap(b.x+(anchor%width+shape.w/2)*b.width/width,b.y+(Math.floor(anchor/width)+shape.h/2)*b.height/width)
    assert.equal((await read()).modes.trial?.moves[0],anchor)
    await cold(save());await tap('zen');await at('zen')
    const zen=(await read()).modes.zen!, move=bestMove(zen)!
    await placeOne(zen,move.index,move.y*8+move.x,8)
    assert.equal((await read()).modes.zen?.turn,zen.turn+1)
    await cold(save());for(const a of ['road','looks','codex']) {await tap(a);await at(a);await back('離線 '+a,'home')}
    const lost=node('small');lost.phase='lost';lost.steps=0;lost.endReason='steps'
    await cold(save(lost));await tap('resume');await tap('share');await page.locator('.share-print').waitFor()
    assert.deepEqual(errors,[])
    const results = {back:checked,offline:['adventure','daily','trial','zen','road','looks','codex','share'],cachedChunks:chunks.length,errors}
    mkdirSync('docs/audit',{recursive:true})
    writeFileSync('docs/audit/' + (process.env.QA_ROUND ? process.env.QA_ROUND + '-' : '') + 'navigation.json',JSON.stringify(results,null,2)+'\n')
    console.log(results)
  } finally { await context.setOffline(false);await context.close() }
} finally { server.close() }
