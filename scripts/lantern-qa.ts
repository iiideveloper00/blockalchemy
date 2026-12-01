import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { newLedger } from '../src/core/events/festival'
import { fresh, type Save } from '../src/core/profile'
import { chooseNode, newRun } from '../src/core/game'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { replayTrial } from '../src/core/modes'
import { eventSchedules, eventTrials } from './event-data'
import { localBrowser } from './mode-browser'
import { auditServer } from './audit-server'
import { measureVisibleText } from './visible-text'

const before = process.argv.includes('--before')
const folder = before ? '.qa/r14-before' : 'dist'
const server = await auditServer(false,4497,folder)
try {
  const { page, context, url } = await localBrowser(1,4497)
  try {
    const errors:string[] = []
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',err=>errors.push(err.message))
    const dev=await context.newCDPSession(page)
    await dev.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
    await dev.send('Network.setBypassServiceWorker',{bypass:true})
    await dev.send('Network.setCacheDisabled',{cacheDisabled:true})
    let measuring=false
    const homeFiles=new Set<string>()
    await page.exposeFunction('homePainted',()=>{measuring=false})
    page.on('request',req=>{
      const path=new URL(req.url()).pathname
      if(measuring && path.endsWith('.js'))homeFiles.add(path)
    })
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(()=>{
      if(location.hash.startsWith('#save=')){
        localStorage.clear()
        localStorage.setItem('blockalchemy.save',decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null,'',location.pathname)
      }
      new MutationObserver((_,observer)=>{
        if(document.querySelector('.studio')){
          void (window as Window & {homePainted?:()=>Promise<void>}).homePainted?.();observer.disconnect()
        }
      }).observe(document,{childList:true,subtree:true})
      Object.defineProperty(navigator,'vibrate',{value:(pattern: number | number[])=>{
        sessionStorage.setItem('lastPulse',JSON.stringify(pattern));return true
      }})
    })
    const solstice=eventSchedules.find(e=>e.slug==='solstice')!, lantern=eventSchedules.find(e=>e.slug==='lantern')!
    const winterTime = new Date('2026-12-21T18:30:00+08:00')
    await page.clock.install({time:winterTime})
    const act=(a:string,n?:number)=>page.locator('[data-act="'+a+'"]'+(n===undefined?'':'[data-n="'+n+'"]')).first()
    const click=(a:string,n?:number)=>act(a,n).click()
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    async function load(s:Save) {
      await page.goto('about:blank')
      await page.goto(url+'/#save='+encodeURIComponent(JSON.stringify(s)))
      await act('settings').waitFor()
    }
    async function shot(name:string) {
      await page.evaluate(async()=>{
        const urls=Array.from(document.querySelectorAll('image[href]'),el=>el.getAttribute('href')!)
        for(const el of document.querySelectorAll('.feast-banner,.feast-map,.feast-route')){
          const match=getComputedStyle(el).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)
          for(const [,src] of match)urls.push(src)
        }
        await Promise.all([...document.images].map(img=>img.decode()))
        await Promise.all(urls.map(async src=>{const img=new Image();img.src=src;await img.decode()}))
      })
      await page.clock.runFor(350)
      await page.screenshot({path:'docs/screenshots/r14-'+name+'.png'})
    }
    function fixture(day:string,id:number){
      const s=fresh(day)
      s.profile.tutorial=true; s.profile.stats.runs=4; s.profile.tips=['route','hud','shop','boss','potion']
      s.visits.lastActive=Date.parse(day+'T18:30:00+08:00')
      const l=newLedger(day)
      l.tokens=53; l.today={placed:8,lines:2,drops:3,chains:0}; l.total={placed:39,lines:18,drops:23,chains:1}
      l.paid=[0,1,2,4]; s.profile.festivals[id]=l
      return s
    }
    const winter=fixture('2026-12-21',solstice.id)
    // The same original R13 settings are migrated by both builds.
    Object.assign(winter.profile,{settings:{speed:1,language:'zh',marks:true,vibration:true,reducedMotion:false,sound:.65,music:.22}})
    await load(winter);await click('festival',solstice.id);await act('feast-shop').waitFor()
    await shot(before?'before-event':'after-event')
    const measurement=await page.evaluate(measureVisibleText)
    const record='docs/audit/r14-text.json'
    const results=existsSync(record)? JSON.parse(readFileSync(record,'utf8')):{}
    results[before?'before':'after']=measurement
    writeFileSync(record,JSON.stringify(results,null,2)+'\n')
    console.log('Winter visible text',measurement.count)
    if(!before){
      assert(results.before && measurement.count <= results.before.count/2)
      const opening=Date.parse(lantern.start), end=Date.parse(lantern.end)
      await page.clock.setSystemTime(opening-60000)
      await page.reload();await page.locator('.feast-preview').waitFor();await shot('preview')
      await click('settings');await click('back')
      await page.clock.fastForward(60001)
      await act('festival',lantern.id).waitFor()
      assert.equal(await page.locator('.feast-preview').count(),0)
      await page.clock.setSystemTime(new Date('2027-02-20T18:30:00+08:00'))
      const sample=fixture('2027-02-20',lantern.id)
      sample.profile.festivals[lantern.id].total.placed=32
      sample.profile.festivals[lantern.id].stars={[lantern.firstTrial+1]:3,[lantern.firstTrial+2]:2}
      measuring=true
      await load(sample)
      const entry=readFileSync(folder+'/index.html','utf8')
      const paths=[...homeFiles,...[...entry.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(hit=>hit[1])]
      const bytes=[...new Set(paths)].reduce((n,path)=>n+gzipSync(readFileSync(folder+path)).length,0)
      assert(paths.some(path=>path.includes('/program-')) && bytes<=70000,JSON.stringify({paths,bytes}))
      await shot('lantern-home');await click('festival',lantern.id);await page.locator('.feast-route').waitFor();await shot('milestones')
      await click('feastMilestone',1);await page.getByRole('dialog').waitFor()
      assert.match(await page.getByRole('dialog').innerText(),/進度.*獎勵.*已入帳/s);await click('close')
      await click('feast-shop');await act('feastPrize',110).waitFor();await shot('shop');await click('feastPrize',110);await click('feastPrize',110)
      await click('feast-map');await act('openTrial',lantern.firstTrial).waitFor();await shot('riddle-atlas')
      const t=eventTrials(lantern)[0]
      async function solve(){
        await page.locator('.v-trial #board').waitFor()
        for(const cell of t.solution){
          const box=(await page.locator('#board').boundingBox())!
          await page.locator('[data-tile="0"]').click()
          const x=box.x+(cell%8+1.5)*box.width/8,y=box.y+((cell>>3)+.5)*box.height/8
          await page.mouse.click(x,y);await page.mouse.click(x,y)
        }
      }
      await click('openTrial',t.id);await solve();await page.locator('.trial-verdict').waitFor()
      assert.equal((await saved()).profile.festivals[lantern.id].stars[t.id],3)
      await page.clock.setSystemTime(end-60000);await page.reload();await click('festival',lantern.id)
      const prior=await saved(), expected=Math.floor(prior.profile.festivals[lantern.id].tokens/lantern.perDust)
      await page.clock.fastForward(60001);await page.getByRole('heading',{name:'下次見'}).waitFor()
      await click('feast-shop');assert.match(await act('feastPrize',110).innerText(),/使用中/)
      const closed=await saved()
      assert.equal(closed.profile.festivals[lantern.id].converted,expected)
      assert.equal(closed.profile.festivals[lantern.id].tokens,0)
      await page.reload();await act('settings').waitFor();assert.equal((await saved()).profile.sand,closed.profile.sand)
      const current=fromResult(replayTrial(t,t.solution),'Nova',114,{id:t.id,moves:t.solution})
      // Use an actual previous-season recipe in the old-version link.
      const wt=eventTrials(solstice)[0]
      const oldWinter={...fromResult(replayTrial(wt,wt.solution),'Luna',104,{id:wt.id,moves:wt.solution}),version:2}
      await page.goto(url+'/#c='+encodeChallenge(oldWinter));await page.locator('.duel-warning').waitFor();await click('acceptDuel')
      await page.locator('[data-tile="0"]').click()
      const box=(await page.locator('#board').boundingBox())!
      for(let i=0;i<2;i++)await page.mouse.click(box.x+3.5*box.width/8,box.y+3.5*box.height/8)
      await page.locator('.duel-verdict').waitFor();assert.match(await page.locator('.duel-verdict').innerText(),/不計勝負/)
      await page.goto(url+'/#c='+encodeChallenge(current));await click('acceptDuel');await solve()
      await page.locator('.duel-verdict').waitFor();assert.match(await page.locator('.duel-verdict').innerText(),/平手/)
      const run=newRun(29,'apprentice',0,'',undefined,false,'aurora',{id:2,chance:24})
      chooseNode(run,run.route.rows[0].indexOf('small'));run.phase='play'
      run.board.fill(null)
      for(let y=1;y<7;y++)for(let x=1;x<7;x++){
        if((x+y)%4!==0 && (x===1||x===6||y===2||y===5||x===3))run.board[y*8+x]={element:((x*2+y)%4) as 0|1|2|3,piece:0,born:0}
      }
      assert.equal(new Set(run.board.flatMap(g=>g?[g.element]:[])).size,4)
      run.score=run.total=128;run.items=['hammer','sand'];sample.run=run
      await page.clock.setSystemTime(new Date('2027-02-20T18:30:00+08:00'))
      await page.setViewportSize({width:360,height:640})
      await load(sample)
      await click('settings');await click('leftHand');await click('back');await click('resume')
      const tileX=(i:number)=>page.locator('[data-tile="'+i+'"]').evaluate(el=>el.getBoundingClientRect().x)
      assert(await tileX(0)>await tileX(2))
      const potionX=await page.locator('.potions').evaluate(el=>el.getBoundingClientRect().x)
      assert(potionX<await page.locator('.slots:not(.potions)').evaluate(el=>el.getBoundingClientRect().x))
      await shot('left-hand')
      const font=()=>page.locator('#score').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))
      const original=await font()
      async function adjust(key:string){await click('pause');await click('settings');await click(key);await click('back');await click('close')}
      await adjust('largeText');assert(Math.abs(await font()/original-1.25)<.01)
      await shot('large-text')
      await adjust('colors');await shot('red-green');await adjust('colors');await shot('blue-yellow')
      await adjust('highContrast')
      await click('pause');await click('settings');await click('haptic');await click('haptic')
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('lastPulse')),'16')
      await click('haptic');assert.equal(await page.evaluate(()=>sessionStorage.getItem('lastPulse')),'40')
      await page.reload();await click('resume')
      assert.deepEqual((await saved()).profile.settings,{...sample.profile.settings,leftHand:true,largeText:true,colors:'blueYellow',highContrast:true})
      // Select the rightmost piece in a left-handed tray and fill a marked row.
      const harvest=await saved(), r=harvest.run!
      r.target=4000;r.board.fill(null)
      for(let i=0;i<7;i++)r.board[i]={element:1,born:0,piece:2,...(i<2?{marked:true as const}:{})}
      r.tray[0]={id:1,shape:0,spin:0,element:3,marked:true}
      await load(harvest);await click('resume')
      await page.locator('[data-tile="0"]').click()
      const board=(await page.locator('#board').boundingBox())!
      for(let i=0;i<2;i++)await page.mouse.click(board.x+7.5*board.width/8,board.y+.5*board.height/8)
      await page.locator('.harvest').waitFor()
      const earned=await saved()
      assert.equal(earned.run?.last?.drops,3)
      assert.equal(earned.profile.festivals[lantern.id].total.drops,harvest.profile.festivals[lantern.id].total.drops+3)
      console.log({initialGzip:bytes,converted:expected,oldVersion:oldWinter.version,collected:earned.run?.last?.drops,errors})
    }
    assert.deepEqual(errors,[])
  } finally {await context.close()}
} finally {server.close()}
