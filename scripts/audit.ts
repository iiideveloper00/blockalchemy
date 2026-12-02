import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { textReport } from './text-report'
import { measureTextDensity } from './text-density'
import { localBrowser } from './mode-browser'
import { auditServer } from './audit-server'
import { inspectLayout, type Finding } from './audit-layout'
import { chooseNode, newRun, resolveRound } from '../src/core/game'
import { encodeChallenge, fromResult } from '../src/core/challenge'
import { eventSchedules } from './event-data'
import { fresh, sync, type Save } from '../src/core/profile'
import { type NodeKind, type Run } from '../src/core/model'
import { grant } from '../src/core/shop'
import { openTrial, trialMove } from '../src/core/modes'
import { trialCatalog } from '../src/core/trialCatalog'

const preset = process.argv.slice(2).at(-1)
const before = preset === 'before'
const fontAudit = preset === 'r19' || preset === 'r20-layout' || preset === 'r20b-layout' || preset === 'r22-layout'
const access = ({
  'left-large': {leftHand:true,largeText:true},
  contrast: {highContrast:true},
  'red-green': {colors:'redGreen'},
  'blue-yellow': {colors:'blueYellow'},
} as const)[preset as 'left-large' | 'contrast' | 'red-green' | 'blue-yellow']
const stage = fontAudit ? (preset === 'r19' ? 'r19-layout' : preset) : access ? 'r14-' + preset : before ? 'before' : 'after'
const textAudit = preset === 'text-before' || preset === 'text-after'
const textBefore = preset === 'text-before'
const compact = !!access || fontAudit || textAudit
const verifyR20b = preset === 'r20b-layout' || (textAudit && !textBefore)
const worker = process.env.QA_WORKER === '2' || before || textAudit || (access && ['contrast','blue-yellow'].includes(preset ?? '')) ? 2 : 1
const port = before ? 4490 : 4490 + worker
const folder = 'docs/audit'
mkdirSync(folder, { recursive: true })
const day = '2026-12-02'
const server = await auditServer(before, port, textBefore ? '.qa/r20-baseline' : undefined)
type Entry = { id: string; name: string; lang: string; width: number; height: number; image?: string; headerGap?: number; issues: Finding[] }
const entries: Entry[] = []
const density: ({ id: string; lang: string } & ReturnType<typeof measureTextDensity>)[] = []
try {
  const { page, context, url } = await localBrowser(worker, port)
  try {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(30000)
    await page.clock.setFixedTime(new Date(day + 'T07:00:00Z'))
    await page.addInitScript('window.__name = fn => fn')
    await page.addInitScript(() => {
      // esbuild retains function names in serialized browser callbacks.
      Object.defineProperty(navigator, 'canShare', { value: () => false })
      if (location.hash.startsWith('#save=')) {
        localStorage.clear()
        localStorage.setItem('blockalchemy.save', decodeURIComponent(location.hash.slice(6)))
        history.replaceState(null, '', location.pathname)
      }
    })
    page.on('pageerror', e => console.error(e))
    const dev = await context.newCDPSession(page)
    await dev.send('Network.setBypassServiceWorker', { bypass: true })
    const tap = (a: string, n?: number) => page.locator('[data-act="' + a + '"]' + (n === undefined ? '' : '[data-n="' + n + '"]')).last().tap()
    for (const lang of ['zh','en'] as const) {
      let lastId = ''
      async function checkR20b(id: string) {
        if (['home', 'welcome', 'festival-home', 'festival-resume', 'festival-preview'].includes(id)) {
          const cards = page.locator('.studio-launch button')
          const labels = (await cards.locator('b,strong').allTextContents()).map(text => text.trim())
          assert.deepEqual(labels, lang === 'zh'
            ? [id === 'festival-resume' ? '繼續煉成' : '冒險煉成', '煉金試煉', '月夜慢煉', '每日挑戰']
            : [id === 'festival-resume' ? 'Resume' : 'Adventure', 'Trials', 'Zen', 'Daily'])
          for (const card of await cards.all()) {
            assert(await card.locator(':scope > svg').isVisible())
            assert(await card.getAttribute('aria-label'))
          }
          assert(await page.locator('.studio-launch .daily-card > svg svg').isVisible(), 'Daily calendar badge')
        }
        if (id === 'stats') {
          const cards = page.locator('.stat-panel .stat-tile')
          assert.equal(await cards.count(), 15)
          for (const card of await cards.all()) {
            assert(await card.locator('svg').isVisible())
            const label = (await card.locator('span').innerText()).trim()
            assert(label && (lang === 'en' || [...label].length <= 4))
            assert.match(await card.locator('strong').innerText(), /\d/)
            assert(await card.getAttribute('aria-label'))
          }
        }
        if (id === 'festival-shop' || id === 'festival-ended') {
          const cards = page.locator('.feast-archive button')
          assert.equal(await cards.count(), 2)
          const artwork = await cards.locator('img').evaluateAll(async (images: HTMLImageElement[]) => {
            await Promise.all(images.map(img => img.decode()))
            return images.map(img => img.getAttribute('src'))
          })
          assert.equal(new Set(artwork).size, 2)
          if (preset === 'r20b-layout') {
            const card = cards.first()
            const label = await card.getAttribute('aria-label')
            assert(label)
            const box = (await card.boundingBox())!
            await dev.send('Input.dispatchTouchEvent', {
              type:'touchStart', touchPoints:[{ x:box.x + box.width / 2, y:box.y + box.height / 2 }],
            })
            await page.locator('.hold-label').waitFor()
            assert.equal(await page.locator('.hold-label').innerText(), label)
            await dev.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
            const title = page.locator('.v-festival .bar strong')
            const original = await title.innerText()
            assert.notEqual(original, label)
            await card.tap()
            await title.filter({hasText:label}).waitFor()
            await tap('festival', eventSchedules[0].id)
            await title.filter({hasText:original}).waitFor()
            if (id === 'festival-shop') await tap('feast-shop')
          }
        }
      }
      async function shot(id: string, name: string) {
        lastId = id
        if(compact && id === 'large') await page.locator('.round-banner').waitFor({state:'detached'})
        await page.waitForTimeout(350) // Inspect the settled text, after entering or flipping a card.
        for (const [width,height] of (textAudit ? [[390,844]] : compact ? [[360,640]] : [[360,640],[390,844],[430,932]])) {
          await page.setViewportSize({width,height})
          await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
          await page.evaluate(() => document.fonts.ready.then(() => undefined))
          if (textAudit) {
            density.push({id, lang, ...await page.evaluate(measureTextDensity)})
            const path = '.qa/r20-text/' + preset
            mkdirSync(path, {recursive:true})
            if (lang === 'zh') await page.screenshot({path: path + '/' + id + '.png'})
            if (verifyR20b) await checkR20b(id)
            continue
          }
          const image = (before ? 'baseline' : 'screens') + '/' + lang + '-' + id + '-' + width + '.jpg'
          const dest = compact ? '.qa/audit/' + stage : before && !id.startsWith('looks-') ? '.qa/audit' : folder
          mkdirSync(dest + '/' + image.split('/')[0], { recursive: true })
          if (!compact) await page.screenshot({ path: dest + '/' + image, quality: 76, animations: 'allow' })
          const plate = await page.screenshot({ style: '#app { --title-fill: none } #screen *, #overlay * { -webkit-text-fill-color: transparent !important; -webkit-text-stroke: 0 !important; text-shadow:none !important }' })
          const issues = await page.evaluate(inspectLayout, plate.toString('base64'))
          if (compact && issues.length) {
            console.log(lang,id,JSON.stringify(issues))
            await page.screenshot({path:dest+'/'+image,quality:76})
          }
          const headerGap = id.startsWith('looks-') ? await page.locator('.cab-tabs').evaluate(tabs =>
            Math.round(tabs.getBoundingClientRect().top - document.querySelector('.bar')!.getBoundingClientRect().bottom)) : undefined
          entries.push({ id, name, lang, width, height, image: dest === folder ? image : undefined, headerGap, issues })
          if (verifyR20b) await checkR20b(id)
        }
      }
      async function load(r: Run | null = null, configure?: (s: Save) => void, newProfile = false) {
        const s = fresh(day)
        Object.assign(s.profile.settings, { language: lang, music: 0, sound: 0 },access)
        if (!newProfile) {
          s.profile.tutorial = true
          s.profile.tips = ['hud','potion','shop','route','boss']
          s.profile.settings.speed = 4
          s.profile.sky.xp = 77
          s.profile.sand = 80
        }
        s.run = r
        if (r) sync(s, day)
        // These fixtures open specific existing screens. Unlock timing has its own browser tests.
        s.pendingHeroReveals = []
        configure?.(s)
        await page.goto('about:blank')
        await page.goto(url + '/#save=' + encodeURIComponent(JSON.stringify(s)))
        await page.locator('.studio').waitFor()
        if (fontAudit || textAudit) {
          await page.locator('.workshop-ready').waitFor()
          await page.locator('.workshop-panel > :is(.workshop-stage, .familiar-picker)').evaluate(async el => {
            await Promise.allSettled(el.getAnimations().map(animation => animation.finished))
          })
        }
        if (r) {
          await tap('resume')
          if (compact) await page.locator('.studio').waitFor({state:'detached'})
        }
      }
      async function detail(a: string, name: string, n?: number) {
        await tap(a,n)
        await page.getByRole('dialog').waitFor()
        await shot(a, name)
        await tap('close')
      }
      function site(kind: NodeKind) {
        const r = newRun(741,'apprentice',0,'',undefined,false,'aurora')
        if (kind === 'boss') {
          r.route.path = [1,1]
          r.order[0] = 'mist'
        } else r.route.rows[0][0] = kind
        assert(chooseNode(r,0))
        return r
      }
      try {
        if (compact) {
          await load()
          await tap('opponents'); await page.locator('.duel-list').waitFor(); await shot('opponents','對手紀錄')
          const opening = newRun(29)
          assert(chooseNode(opening,opening.route.rows[0].indexOf('small')))
          const invite = encodeChallenge(fromResult(opening,'Nova',0))
          await page.goto(url+'/#c='+invite); await page.locator('.letter-score').waitFor()
          await shot('letter','挑戰書')
          await tap('acceptDuel'); await page.locator('.ghost-caption').waitFor()
          await shot('duel-play','好友挑戰棋盤')
          await load(null,s=>{
            s.challenges.entries=[{token:invite,sent:false,unread:true,mine:0}]
          })
          await tap('opponents'); await page.locator('.duel-row').waitFor()
          await shot('duel-history','對手成績')
          const event = eventSchedules[0]
          await page.clock.setFixedTime(new Date(Date.parse(event.start)+3*86400000))
          await load()
          await shot('festival-home','活動工坊')
          await load(null,s=>{s.run=site('small')})
          await shot('festival-resume','活動工坊續玩')
          await tap('festival',event.id)
          await page.locator('.feast-route').waitFor()
          await shot('festival-overview','祭典手帳')
          await detail('feastDaily','每日委託詳情',0)
          await detail('feastMilestone','里程碑詳情',1)
          await detail('feastRule','活動規則')
          await tap('feast-shop'); await page.locator('.feast-shop').waitFor(); await shot('festival-shop','祭典小舖')
          await tap('feast-map'); await page.locator('.feast-map').waitFor(); await shot('festival-atlas','燈謎星圖')
          await tap('openTrial',event.firstTrial); await page.locator('.v-trial #board').waitFor(); await shot('festival-trial','祭典試煉')
          await page.clock.setFixedTime(new Date(Date.parse(event.end)+1000))
          await load(); await tap('festival',event.id); await page.locator('.feast-farewell').waitFor(); await shot('festival-ended','閉幕')
          await page.clock.setFixedTime(new Date(Date.parse(event.start)-86400000))
          await load(); await shot('festival-preview','下一檔預告')
          await page.clock.setFixedTime(new Date(day+'T07:00:00Z'))
        }
        const newHome = verifyR20b && textAudit
        await load(null, undefined, newHome)
        await shot('home','工坊')
        if (newHome) await load()
        if (textAudit) {
          await tap('decorateWorkshop'); await page.locator('.workshop-editor').waitFor()
          await shot('workshop','Workshop')
          await tap('back')
        }
        await detail('weekly','本週異變')
        await detail('loginInfo','登入獎勵')
        await tap('new')
        await shot('choose','冒險選角')
        await detail('masterInfo','熟練度')
        await tap('back')
        await tap('road')
        await shot('road','煉金星路')
        await tap('starClaim',0)
        await shot('claim','星路領獎')
        await tap('home')
        await tap('looks')
        for (const [i,name] of ['材質','棋盤','鍋子','頭像框'].entries()) {
          await tap('lookGroup',i)
          await shot('looks-'+i,'外觀 · '+name)
        }
        await detail('titles','稱號')
        await tap('back')
        await tap('codex')
        for (const [i,name] of ['觸媒','附魔','鍋主','煉金師'].entries()) {
          await tap('tab',i)
          await shot('codex-'+i,'圖鑑 · '+name)
        }
        await detail('codexInfo','圖鑑詳情',0)
        await tap('back')
        for (const [id,name,a] of [['awards','成就','awardInfo'],['tasks','委託','missionInfo'],['stats','統計',''],['settings','設定','']]) {
          await tap(id)
          await shot(id,name)
          if (a) await detail(a,name+'詳情',0)
          if (id === 'settings' && textAudit) await detail('about', 'About')
          await tap('back')
        }
        await tap('trials')
        for (let i=0;i<9;i++) {
          await shot('chapter-'+(i+1),'試煉星圖 · '+(i+1))
          await tap('openTrial',i*10)
          await shot('trial-'+(i+1),'試煉棋盤 · '+(i+1))
          if (i===0) {
            await detail('modeInfo','試煉規則')
            await tap('trialHint')
            await shot('hint','試煉提示')
          }
          await tap('trials')
          if (i<8) await tap('chapterNext')
        }
        await tap('home')
        await load(null,s => { s.modes.trial = {id:0,moves:[...trialCatalog[0].solution]} })
        await tap('trials')
        await tap('openTrial',0)
        await shot('trial-result','試煉結算')
        if (compact) {
          await detail('challenge','建立挑戰書')
        }
        // Find a legal unsuccessful attempt using the same moves as the player.
        const failed = trialCatalog.flatMap(t => {
          const run = openTrial(t), moves: number[] = []
          while (run.phase === 'play') {
            const cell = Array.from({length:run.board.length},(_,j)=>j).reverse().find(j=>trialMove(t,run,j))
            if (cell === undefined) break
            moves.push(cell)
          }
          return run.phase === 'lost' ? [{id:t.id,moves}] : []
        })[0]
        assert(failed)
        await load(null,s=>{s.modes.trial=failed})
        await tap('trials'); await tap('openTrial',failed.id)
        await shot('trial-fail','試煉失敗')
        await tap('trials')
        await tap('home')
        await tap('zen')
        await shot('zen','月夜慢煉')
        await detail('zenSummary','慢煉結算')
        await tap('home')
        await tap('daily')
        await shot('daily','每日挑戰航圖')
        await load(newRun(741))
        await shot('route','冒險航圖')
        await detail('forecast','鍋主預報')
        await detail('stopInfo','航點詳情')
        for (const [kind,name] of [['small','小鍋'],['large','大鍋'],['elite','菁英'],['boss','鍋主'],['chest','寶箱'],['event','奇遇'],['camp','營火'],['shop','商店']] as const) {
          const r = site(kind)
          if (kind==='small') { r.phase='play'; r.relics=[grant(15)]; r.gold=20 }
          await load(r)
          await shot(kind,name)
          if (kind==='small') {
            await detail('potion','藥劑',0)
            await detail('relic','觸媒',0)
            await detail('pause','暫停')
            await tap('bag')
            await shot('bag','方塊袋')
            await tap('back')
          }
          if (kind==='elite' || kind==='boss') {
            await tap('enter')
            await shot(kind+'-play',name+'戰鬥')
            if (kind==='elite') {
              r.score = r.target
              resolveRound(r)
              delete r.clearPending
              await load(r)
              if (compact) await page.locator('.reward-room').waitFor()
              await shot('elite-reward','菁英戰利品')
            }
          }
          if (kind==='shop') await detail('offer','商品詳情',0)
          if (kind==='event') {
            await detail('inspectDeal','奇遇選項')
            await tap('bargain',1)
            await shot('outcome','奇遇結算')
          }
          if (kind==='camp') await detail('campCut','營火整備')
          if (kind==='chest') await detail('inspectGift','寶箱選物')
        }
        for (const [id,name] of [['clear','過關'],['won','通關'],['lost','失敗'],['endless','無盡結算']]) {
          const r = site('small')
          if (id==='won') r.round=23
          r.score = id==='lost' || id==='endless' ? r.target-13 : r.target
          r.total=r.score
          if (id==='lost'||id==='endless') {r.phase='lost'; r.steps=0; r.endReason='steps'; r.endless=id==='endless'}
          else {resolveRound(r); if(id==='won') delete r.clearPending}
          await load(r)
          if (compact) await page.locator(id === 'clear' ? '.clearance' : '.result-print').waitFor()
          await shot(id,name)
          if (id==='lost') {
            await detail('resultInfo','本局紀錄')
            await detail('share','分享圖卡')
          }
        }
        await load(null,s=>{s.profile.tutorial=false})
        await tap('new')
        for (let i=1;i<=3;i++) {
          await shot('tutorial-'+i,'教學 · '+i)
          await tap('lessonNext')
        }
        await page.locator('.v-departure').waitFor()
        await shot('departure','出發')
        await load(null,s=>{s.visits.lastActive=Date.parse(day+'T07:00:00Z')-9*3600000;s.visits.opens=2})
        await shot('welcome','回訪')
        for (const platform of ['Android','iPhone']) {
          await dev.send('Emulation.setUserAgentOverride',{userAgent: platform==='Android'?'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36':'Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1'})
          await load(null,s=>{s.visits.opens=2})
          if (platform==='Android') await page.evaluate(()=>window.dispatchEvent(new Event('beforeinstallprompt',{cancelable:true})))
          await page.locator('.install-art').waitFor()
          await shot('install-'+platform,platform+' 安裝提示')
        }
        await dev.send('Emulation.setUserAgentOverride',{userAgent:''})
      } catch(error) { throw new Error(lang+' after '+lastId,{cause:error}) }
    }
    assert.deepEqual(errors,[])
    if (textAudit) {
      const ranked = density.sort((a,b) => a.lang.localeCompare(b.lang) || b.count - a.count || a.id.localeCompare(b.id))
      const round = process.env.QA_ROUND ?? 'r20'
      writeFileSync(folder+'/'+round+'-'+preset+'.json', JSON.stringify(ranked, null, 2)+'\n')
      if (!textBefore) textReport(ranked, round)
      console.log(ranked.length + ' screen states, zero console errors.')
    } else {
      writeFileSync(folder+'/'+stage+'.json',JSON.stringify(entries)+'\n')
      if (compact) {
        const required = new Set(['overflow', 'truncation', 'small', 'overlap'])
        const findings = entries.flatMap(e => fontAudit && preset !== 'r20b-layout' ? e.issues.filter(issue => required.has(issue.kind)) : e.issues)
        assert.equal(findings.length, 0, 'Layout findings in ' + stage)
      }
      console.log(entries.length+' screenshots, '+entries.reduce((n,e)=>n+e.issues.length,0)+' findings, zero console errors.')
    }
  } finally {
    await context.close()
  }
} finally { server.close() }
