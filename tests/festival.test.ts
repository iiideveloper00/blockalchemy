import { existsSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import winter from '../src/core/events/solstice/schedule.json'
import content from '../src/core/events/solstice/program.json'
import puzzles from '../src/core/events/solstice/trials.json'
import { activeAt, dailyTasks, earn, phaseAt, reconcile, redeem, ruleFor, wearPrize, type Program, type Schedule } from '../src/core/events/festival'
import { chooseNode, draw, evaluate, newRun, place } from '../src/core/game'
import { acceptRun, decodeChallenge, encodeChallenge, fromResult, verdict } from '../src/core/challenge'
import { dayKey, type Result } from '../src/core/model'
import { encode, fresh } from '../src/core/profile'
import { openTrial, replayTrial, solveTrial, trialStars, type Trial } from '../src/core/modes'
import { Journal, saveKey } from '../src/core/journal'
import { asset, loadProgram, loadPuzzles, programFor, schedules, wordsFor } from '../src/ui/eventCatalog'
import { countdown, eventBanner } from '../src/ui/eventHome'
import { festivalPage } from '../src/ui/festival'

const event = winter as Schedule, program = content as Program
const start = Date.parse(event.start), end = Date.parse(event.end)
const hand = { lines: [[0,1,2,3,4,5,6,7]], drops: 2, dropChain: 2 } as Result
const trials = puzzles as unknown as Trial[]
function restore(raw: string, now = start) {
  const journal = new Journal(() => ({ getItem: key => key === saveKey ? raw : null, setItem() {} }),
    () => dayKey(now), id => trials.find(t => t.id === id))
  const s = journal.load()
  expect(journal.issue).toBeUndefined()
  return s
}
describe('台灣活動日曆', () => {
  it('validates every discovered schedule, illustration, reward and puzzle without a manual registry', async () => {
    const ids = new Set<number>(), prizes = new Set<number>(), boards = new Set<number>()
    for (const pack of schedules) {
      expect(pack.id).toBeGreaterThan(0); expect(ids.has(pack.id)).toBe(false); ids.add(pack.id)
      expect(Date.parse(pack.end)).toBeGreaterThan(Date.parse(pack.start))
      expect(pack.perDust).toBeGreaterThan(0); expect(pack.chance).toBeGreaterThanOrEqual(0); expect(pack.chance).toBeLessThanOrEqual(100)
      await loadProgram(pack)
      const data = programFor(pack), words = wordsFor(pack)
      expect(data.daily.length).toBeGreaterThanOrEqual(3)
      for (const key of ['name','rule','currency','chapter'] as const) expect(words[key]).toHaveLength(2)
      for (const item of data.shop) {
        expect(item.id).toBeGreaterThanOrEqual(100); expect(prizes.has(item.id)).toBe(false); prizes.add(item.id)
        expect(words.items[item.id]).toHaveLength(2); expect(item.cost).toBeGreaterThan(0)
      }
      for (const plate of [pack.banner,pack.workshop,pack.vista,...(pack.routeArt?[pack.routeArt]:[]),...data.shop.map(item=>item.id)]) expect(existsSync('public' + asset(pack,plate))).toBe(true)
      const chapter = await loadPuzzles(pack)
      expect(chapter).toHaveLength(pack.trialCount)
      chapter.forEach((t,i) => {
        expect(t.id).toBe(pack.firstTrial+i); expect(boards.has(t.id)).toBe(false); boards.add(t.id)
        expect(t.id).toBeGreaterThanOrEqual(1000); expect(t.id).toBeLessThan(65536)
        expect(solveTrial(t)?.length).toBe(t.optimal)
        expect(trialStars(t,replayTrial(t,t.solution))).toBe(3)
      })
    }
  })
  it.each([
    ['2026-12-14T00:00:00+08:00','before'], ['2026-12-14T15:59:59.999Z','before'],
    ['2026-12-14T16:00:00Z','active'], ['2026-12-21T07:00:00-08:00','active'],
    ['2027-01-05T15:59:00Z','active'], ['2027-01-05T15:59:59.999Z','active'],
    ['2027-01-05T16:00:00Z','ended'], ['2027-02-01T12:00:00-08:00','ended'],
  ])('renders both the schedule and home at %s', (time, expected) => {
    const now = Date.parse(time)
    expect(phaseAt(event,now)).toBe(expected)
    expect(!!activeAt([event],now)).toBe(expected === 'active')
    expect(eventBanner(now).includes('data-end=')).toBe(expected === 'active')
    if (now === end-1 || now === end-60000) expect(countdown(event,now)).toMatch(/1分$/)
  })
  it('discovers the complete content pack by folder name', async () => {
    expect(schedules).toContainEqual(event)
    await loadProgram(event)
    expect(programFor(event)).toEqual(program)
    expect((await loadPuzzles(event)).length).toBe(event.trialCount)
    expect(program.shop.every(item => wordsFor(event).items[item.id].length === 2 && asset(event,item.id).endsWith('.svg'))).toBe(true)
  })
  it('pays daily tasks once, uses Taiwan midnight, and carries milestones through New Year', () => {
    const p = fresh().profile, before = Date.parse('2026-12-31T15:59:59.999Z')
    const l = reconcile(p,event,before)!
    for (let i=0; i<110; i++) earn(p,event,program,hand,before)
    expect(l.dailyPaid).toHaveLength(3); expect(l.paid).toHaveLength(10)
    expect(l.tokens).toBe(220 + dailyTasks(event,program,l.day).reduce((sum,t)=>sum+t.reward,0) + program.milestones.reduce((sum,t)=>sum+t.reward,0))
    expect(earn(p,event,program,hand,before)).toBe(2)
    const balance = l.tokens
    reconcile(p,event,before+1)
    expect(l.day).toBe('2027-01-01'); expect(l.dailyPaid).toEqual([])
    expect(l.today.placed).toBe(0); expect(l.tokens).toBe(balance); expect(l.total.placed).toBe(111)
    expect(reconcile(p,event,before)).toBeUndefined()
  })
  it('converts once on returning offline, preserves all six worn rewards, and rejects late purchases and earnings', async () => {
    await loadProgram(event)
    const s = fresh(dayKey(start)), p = s.profile, ledger = reconcile(p,event,end-1)!
    const cost = program.shop.reduce((sum,item)=>sum+item.cost,0)
    expect(redeem(p,event,program.shop[0],end-1)).toBe(false)
    ledger.tokens = cost + 11
    for (const item of program.shop) {
      expect(redeem(p,event,item,end-1)).toBe(true)
      expect(redeem(p,event,item,end-1)).toBe(false)
      expect(wearPrize(p,event,item)).toBe(true)
    }
    const loaded = restore(encode(s),end).profile
    expect(earn(loaded,event,program,hand,end)).toBe(0)
    expect(loaded.sand).toBe(3); expect(loaded.festivals[event.id].tokens).toBe(0)
    expect(redeem(loaded,event,program.shop[0],end)).toBe(false)
    reconcile(loaded,event,end+86400000); expect(loaded.sand).toBe(3)
    expect(reconcile(loaded,event,end-1)).toBeUndefined()
    expect(loaded.sky.title).toBe(105); expect(loaded.sky.frame).toBe(104); expect(loaded.theme).toBe(102)
    expect(wearPrize(loaded,event,program.shop[0])).toBe(true)
    expect(loaded.sky.material).toBe(100)
    expect(festivalPage(event,loaded,'overview',end)).toContain('下次見')
    expect(festivalPage(event,loaded,'shop',end)).toContain('芝麻糖衣')
  })
  it('can run a second data-only schedule with its own currency, rules and settlement', () => {
    const next = {...event,id:2,slug:'lantern',start:event.end,end:'2027-02-01T00:00:00+08:00',perDust:5,chance:55}
    const p = fresh().profile
    reconcile(p,event,end-1)!.tokens=10
    expect(activeAt([event,next],end)).toBe(next)
    const l = reconcile(p,next,end)!
    expect(ruleFor(next)).toEqual({id:2,chance:55})
    reconcile(p,event,end)
    expect(l.tokens).toBe(0); expect(p.sand).toBe(3)
    l.tokens=11; reconcile(p,next,Date.parse(next.end)); expect(p.sand).toBe(5)
  })
})
describe('湯圓配方與相容性', () => {
  it('replays the recorded rule after expiry for adventure and daily while leaving ordinary draws identical', () => {
    for (const daily of ['',dayKey(start)]) {
      const a = newRun(43,'apprentice',0,daily,undefined,false,'frost',ruleFor(activeAt([event],start)))
      chooseNode(a,a.route.rows[0].indexOf('small'))
      const c = decodeChallenge(encodeChallenge(fromResult(a,'湯圓',104)))
      vi.useFakeTimers()
      try {
        vi.setSystemTime(end+10000)
        expect(activeAt([event],Date.now())).toBeUndefined()
        const b = acceptRun(c)
        expect(b).toEqual(a); expect(c.frame).toBe(104)
        const plain = structuredClone(a); delete plain.festival
        let marks = 0
        for (let i=0; i<35; i++) {
          draw(a); draw(b); draw(plain)
          expect(a.tray).toEqual(b.tray)
          expect(a.tray.map(t => { const { marked,...piece }=t!; return piece })).toEqual(plain.tray)
          expect(a.rng).toBe(plain.rng); marks+=a.tray.filter(t=>t?.marked).length
        }
        expect(marks).toBeGreaterThan(0); expect(marks).toBeLessThan(105)
      } finally { vi.useRealTimers() }
    }
  })
  it('keeps the R12 recipe playable and unranked', () => {
    const old = newRun(9); old.deal!.version=1
    chooseNode(old,old.route.rows[0].indexOf('small'))
    const token = encodeChallenge(fromResult(old,'月光',7)), invite=decodeChallenge(token)
    const r=acceptRun(invite)
    expect(r).toEqual(old); expect(verdict(invite,1)).toBe('friendly')
    r.phase='play'; expect(place(r,0,0,0)).toBeTruthy()
    expect(fromResult(r,'回敬',0).version).toBe(1)
  })
  it('counts marked crossing cells only once, preserves held tiles and chains committed clears', () => {
    const r = newRun(20,'apprentice',0,'',undefined,false,undefined,{id:1,chance:100})
    chooseNode(r,r.route.rows[0].indexOf('small')); r.phase='play'; r.target=999999
    r.tray[0]={id:2,shape:0,spin:0,element:1}
    draw(r,true)
    expect(r.tray[0]?.marked).toBeUndefined()
    const clear = (cross=false) => {
      r.tray[0]={id:2,shape:0,spin:0,element:1,marked:true}
      r.board=Array(64).fill(null)
      for(let i=1;i<8;i++){
        r.board[i]={element:1,born:0,piece:2,marked:true}
        if(cross)r.board[8*i]={element:1,born:0,piece:2,marked:true}
      }
      const prev=structuredClone(r)
      evaluate(r,r.tray[0],0,0)
      expect(r).toEqual(prev)
      return place(r,0,0,0)!
    }
    expect(clear(true)).toMatchObject({drops:15,dropChain:1})
    expect(clear()).toMatchObject({drops:8,dropChain:2})
    r.tray[0]={id:2,shape:0,spin:0,element:1}
    expect(place(r,0,0,0)).toMatchObject({drops:0,dropChain:0})
  })
  it('migrates missing ledgers in an existing run and its time-sand snapshot', () => {
    const s=fresh(); s.run=newRun(123); s.undo=structuredClone(s.run); s.undoProfile=structuredClone(s.profile)
    const raw=JSON.parse(encode(s)); delete raw.profile.festivals; delete raw.undoProfile.festivals
    const migrated=restore(JSON.stringify(raw))
    expect(migrated.profile.festivals).toEqual({}); expect(migrated.undoProfile!.festivals).toEqual({})
    expect(migrated.run).toEqual(s.run)
  })
  it.each(trials)('certifies the shortest solution and saved attempt of solstice trial $id', t => {
    expect(solveTrial(t,openTrial(t))?.length).toBe(t.optimal)
    const r=replayTrial(t,t.solution)
    expect(trialStars(t,r)).toBe(3)
    const s=fresh(); s.modes.trial={id:t.id,moves:t.solution.slice(0,1)}
    expect(restore(encode(s)).modes.trial).toEqual(s.modes.trial)
    expect(decodeChallenge(encodeChallenge(fromResult(r,'冬星',104,{id:t.id,moves:t.solution}))).trial).toBe(t.id)
  })
})

