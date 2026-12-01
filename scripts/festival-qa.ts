import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { replayTrial } from '../src/core/modes'
import { eventSchedules, eventTrials } from './event-data'
import winter from '../src/core/events/solstice/schedule.json'
import { newLedger, ruleFor } from '../src/core/events/festival'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { chooseNode, newRun } from '../src/core/game'
import { fresh, type Save } from '../src/core/profile'
import { localBrowser } from './mode-browser'
import { auditServer } from './audit-server'

const shotPrefix=process.argv.includes('--verify-only') ? '.qa/r13-' : 'docs/screenshots/r13-'
const server = await auditServer(false,4498)
try {
  const { context, page, url } = await localBrowser(1,4498)
  try {
    const errors: string[] = []
    page.on('pageerror',error => errors.push(error.message))
    page.on('console',msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    const dev = await context.newCDPSession(page)
    await dev.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
    await dev.send('Network.setBypassServiceWorker',{bypass:true})
    await page.addInitScript('window.__name = fn => fn')
    const homeFiles = new Set<string>()
    let measuring = false
    await page.exposeFunction('festivalHomeReady',() => { measuring = false })
    page.on('request',request => {
      const path = new URL(request.url()).pathname
      if (measuring && path.endsWith('.js')) homeFiles.add(path)
    })
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.studio')) return
        void (window as Window & { festivalHomeReady?: () => Promise<void> }).festivalHomeReady?.()
        observer.disconnect()
      })
      observer.observe(document,{childList:true,subtree:true})
    })
    await page.clock.install({time:new Date('2026-12-14T00:00:00+08:00')})
    await page.goto(url)
    const act = (name: string, n?: number) => page.locator('[data-act="'+ name +'"]' + (n===undefined?'':'[data-n="'+n+'"]')).first()
    const click = (name: string, n?: number) => act(name,n).click()
    const shot = async (name: string) => {
      // Stylesheet backgrounds and inline SVG <image> do not participate in document.images.
      await page.evaluate(async () => {
        await Promise.all([...document.images].map(img=>img.decode()))
        const urls: string[]=[]
        for (const el of document.querySelectorAll('image[href]')) urls.push(el.getAttribute('href')!)
        for (const el of document.querySelectorAll('.feast-banner,.feast-map')) {
          const match=getComputedStyle(el).getPropertyValue(el.matches('.feast-banner')?'--poster':'--map').trim().slice(4,-1).replaceAll('"','').replaceAll("'","")
          if(match)urls.push(match)
        }
        await Promise.all(urls.filter(Boolean).map(async src=>{const img=new Image();img.src=src;await img.decode()}))
      })
      await page.clock.runFor(name === 'tangyuan-clear' ? 180 : 50)
      await page.screenshot({path:shotPrefix+name+'.png'})
    }
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('blockalchemy.save')!) as Save)
    await act('new').waitFor()
    assert.equal(await act('festival').count(),0)
    await click('settings'); await click('back')
    const start = Date.parse(winter.start), end = Date.parse(winter.end)
    await page.clock.setSystemTime(start-120000)
    await page.reload(); await act('new').waitFor()
    await click('settings'); await click('back')
    assert.equal(await act('festival').count(),0)
    await page.clock.fastForward(120100)
    await act('festival').waitFor()
    await page.clock.setSystemTime(new Date('2026-12-21T18:30:00+08:00'))
    const s = fresh('2026-12-21')
    s.profile.tutorial=true; s.profile.stats.runs=4; s.profile.tips=['route','hud','potion','shop','boss']
    s.visits.lastActive=Date.parse('2026-12-21T18:30:00+08:00')
    const ledger = newLedger('2026-12-21')
    ledger.tokens=53
    ledger.today={placed:8,lines:2,drops:3,chains:0}; ledger.total={placed:39,lines:18,drops:23,chains:1}
    ledger.paid=[0,1,2,4]; s.profile.festivals[winter.id]=ledger
    await page.evaluate(raw => localStorage.setItem('blockalchemy.save',raw),JSON.stringify(s))
    await page.goto('about:blank')
    measuring = true
    await page.goto(url)
    await act('festival').waitFor()
    assert([...homeFiles].some(file => file.includes('/program-')))
    await shot('winter-home')
    await page.locator('.feast-banner').screenshot({path:shotPrefix+'banner.png'})
    await click('festival'); await act('feast-shop').waitFor()
    await shot('event')
    await click('feast-shop'); await act('feastPrize',100).waitFor()
    await shot('shop')
    const plates = await page.locator('.feast-shop img').evaluateAll(images=>images.map(el=>({width:el.clientWidth,height:el.clientHeight,src:(el as HTMLImageElement).currentSrc})))
    assert(plates.length===6 && plates.every(p=>p.height>=44 && p.width>=44 && p.src),JSON.stringify(plates))
    await click('feastPrize',100); await click('feastPrize',100)
    assert.equal((await saved()).profile.sky.material,100)
    await click('feast-map'); await act('openTrial',1011).waitFor()
    await shot('star-atlas')
    await click('openTrial',1000); await page.locator('.v-trial #board').waitFor()
    const tapCell=async (x:number,y:number) => {
      const box=(await page.locator('#board').boundingBox())!
      await page.mouse.click(box.x+(x+.5)*box.width/8,box.y+(y+.5)*box.height/8)
    }
    await page.locator('[data-tile="0"]').click()
    await tapCell(3,3); await tapCell(3,3)
    await page.locator('.trial-verdict').waitFor()
    assert.equal((await saved()).profile.festivals[1].stars[1000],3)
    await page.reload(); await click('festival'); await click('feast-shop')
    assert.match(await act('feastPrize',100).innerText(),/使用中/)
    const playSave=await saved()
    const r=newRun(241,'apprentice',0,'',undefined,false,'frost',ruleFor(winter))
    chooseNode(r,r.route.rows[0].indexOf('small'))
    const opening = structuredClone(r), letter = fromResult(opening,'雪夜',104)
    r.phase='play';r.target=3000;r.board.fill(null)
    for(let x=0;x<7;x++){
      r.board[48+x]={element:(x%4) as 0|1|2|3,piece:x,born:0,...(x%3===0?{marked:true as const}:{})}
      r.board[56+x]={element:((x+1)%4) as 0|1|2|3,piece:x,born:0,...(x%3===0?{marked:true as const}:{})}
    }
    r.tray=[{id:1,shape:0,element:0,spin:0,marked:true},{id:2,shape:0,element:1,spin:0,marked:true},{id:3,shape:5,element:2,spin:0}]
    playSave.run=r
    await page.evaluate(raw=>localStorage.setItem('blockalchemy.save',raw),JSON.stringify(playSave))
    await page.reload(); await click('resume'); await page.locator('.v-play .festival-vista').waitFor()
    await shot('snow-play')
    await page.locator('[data-tile="0"]').click(); await tapCell(7,6); await tapCell(7,6)
    await page.waitForFunction(()=>!document.querySelector('[data-tile="0"]:not(.empty)') && !!document.querySelector('[data-tile="1"]'))
    await page.clock.fastForward(2000)
    await page.locator('[data-tile="1"]').click(); await tapCell(7,7); await tapCell(7,7)
    await page.locator('.harvest.chain').waitFor()
    await shot('tangyuan-clear')
    assert.equal((await saved()).run?.last?.dropChain,2)
    await page.clock.fastForward(2000)
    await page.clock.setSystemTime(end-60000)
    await page.reload(); await click('festival')
    assert.match(await page.locator('time[data-end]').innerText(),/1分/)
    const prior=await saved(), expected=Math.floor(prior.profile.festivals[1].tokens/winter.perDust)
    await page.clock.fastForward(60001)
    await page.getByRole('heading',{name:'下次見'}).waitFor()
    await shot('ended')
    const after=await saved()
    assert.equal(after.profile.festivals[1].tokens,0)
    assert.equal(after.profile.festivals[1].converted,expected)
    // The same midnight also grants the next daily login reward.
    assert(after.profile.sand >= prior.profile.sand + expected)
    await click('feast-shop');assert.match(await act('feastPrize',100).innerText(),/使用中/)
    await page.reload(); await act('festival').waitFor()
    assert.equal(await page.locator('button.feast-banner').count(),0)
    await page.locator('.feast-preview').waitFor()
    assert.equal((await saved()).profile.sand,after.profile.sand)
    await page.setViewportSize({width:360,height:640})
    await click('festival');await click('feast-shop')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight))
    await page.goto(url+'/#c='+encodeChallenge(letter))
    await click('acceptDuel'); await page.locator('.v-play .ghost-caption').waitFor()
    const received=(await saved()).run!
    for(const key of ['seed','rng','order','deck','tray','target','festival','deal'] as const) assert.deepEqual(received[key],opening[key])
    await page.goto(url+'/#c='+encodeChallenge({...letter,version:1,festival:undefined,frame:3}))
    await page.locator('.duel-warning').waitFor()
    await click('acceptDuel'); await page.locator('.v-play .ghost-caption').waitFor()
    assert.match(await page.locator('.ghost-caption').innerText(),/不計勝負/)
    const winterTrial = eventTrials(eventSchedules.find(e=>e.id===winter.id)!)[0]
    const trialPacket = fromResult(replayTrial(winterTrial,winterTrial.solution),'冬星',104,{id:winterTrial.id,moves:winterTrial.solution})
    await page.goto(url+'/#c='+encodeChallenge(trialPacket)); await click('acceptDuel')
    await page.locator('.v-trial .ghost-caption').waitFor()
    await page.locator('[data-tile="0"]').click(); await tapCell(3,3); await tapCell(3,3)
    await page.locator('.duel-verdict').waitFor(); assert.equal(await page.locator('.duel-verdict h1').innerText(),'平手')
    assert.equal((await saved()).profile.festivals[1].converted,expected)
    const html=readFileSync('dist/index.html','utf8')
    const files=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(m=>m[1])
    const initial=[...new Set([...files,...homeFiles])]
    assert(!initial.some(file=>['/trials-','/trialCatalog-','/festival-'].some(prefix=>file.includes(prefix))),JSON.stringify(initial))
    const bytes=initial.reduce((n,path)=>n+gzipSync(readFileSync('dist'+path)).length,0)
    assert(bytes<=70000)
    assert.deepEqual(errors,[])
    console.log({initialGzip:bytes, converted:expected, errors, screenshots:8})
  } finally { await context.close() }
} finally { server.close() }

