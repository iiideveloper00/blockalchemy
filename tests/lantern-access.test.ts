import { describe, expect, it } from 'vitest'
import lantern from '../src/core/events/lantern/schedule.json'
import winter from '../src/core/events/solstice/schedule.json'
import rawProgram from '../src/core/events/lantern/program.json'
import { activeAt, earn, reconcile, redeem, upcomingBetween, wearPrize, type Program } from '../src/core/events/festival'
import { acceptRun, decodeChallenge, encodeChallenge, fromResult, verdict } from '../src/core/challenge'
import { newRun, chooseNode, place } from '../src/core/game'
import { decodeSave, encode, fresh } from '../src/core/profile'
import { dayKey, type Result } from '../src/core/model'
import { eventBanner } from '../src/ui/eventHome'

const events = [lantern,winter], start = Date.parse(lantern.start), end = Date.parse(lantern.end)
describe('元宵提燈會', () => {
  it('opens and closes at the Taiwan boundary, and previews only the gap', () => {
    expect(dayKey(start)).toBe('2027-02-16')
    expect(dayKey(end-1)).toBe('2027-03-02')
    expect(upcomingBetween(events,Date.parse(winter.start)-1)).toBeUndefined()
    expect(upcomingBetween(events,Date.parse(winter.end)-1)).toBeUndefined()
    for (const now of [Date.parse(winter.end),start-1]) {
      expect(activeAt(events,now)).toBeUndefined()
      expect(upcomingBetween(events,now)).toBe(lantern)
      expect(eventBanner(now)).toContain('下一檔預告')
    }
    for (const now of [Date.parse('2027-02-15T08:00:00-08:00'),end-1]) {
      expect(activeAt(events,now)).toBe(lantern)
      expect(upcomingBetween(events,now)).toBeUndefined()
    }
    expect(activeAt(events,end)).toBeUndefined()
    expect(upcomingBetween(events,end)).toBeUndefined()
  })
  it('keeps the lantern wallet separate and all six prizes after closing', () => {
    const s=fresh(dayKey(start)), p=s.profile, program=rawProgram as Program
    reconcile(p,winter,Date.parse(winter.end)-1)!.tokens=7
    reconcile(p,winter,start)
    const l=reconcile(p,lantern,start)!
    expect(l.tokens).toBe(0)
    expect(earn(p,lantern,program,{lines:[],drops:1} as unknown as Result,start)).toBe(1)
    l.tokens=program.shop.reduce((sum,item)=>sum+item.cost,11)
    for(const item of program.shop) expect(redeem(p,lantern,item,end-1)).toBe(true)
    const restored=decodeSave(encode(s),dayKey(end)).profile
    reconcile(restored,lantern,end)
    reconcile(restored,lantern,end+86400000)
    expect(restored.sand).toBe(5)
    expect(restored.festivals[lantern.id]).toMatchObject({converted:3,tokens:0})
    for(const item of program.shop) expect(wearPrize(restored,lantern,item)).toBe(true)
  })
  it('keeps an R13 winter invite playable, friendly and reproducible', () => {
    const original=newRun(13,'apprentice',0,'',undefined,false,undefined,{id:1,chance:24})
    original.deal!.version=2
    chooseNode(original,original.route.rows[0].indexOf('small'))
    const invite=decodeChallenge(encodeChallenge(fromResult(original,'Winter',104)))
    const guest=acceptRun(invite)
    expect(guest).toEqual(original)
    guest.phase='play'
    expect(place(guest,0,0,0)).toBeTruthy()
    expect(verdict(invite,guest.total)).toBe('friendly')
    expect(fromResult(guest,'Luna',114).version).toBe(2)
  })
})
describe('舒適度設定',()=>{
  it.each([true,false])('migrates old vibration %s in both profile snapshots',enabled=>{
    const s=fresh()
    const old={language:'en',music:.25,sound:0,speed:2,vibration:enabled,marks:false,reducedMotion:true}
    const raw=JSON.stringify({...s,version:5,profile:{...s.profile,settings:old},undoProfile:{...s.profile,settings:old}})
    const restored=decodeSave(raw)
    expect(restored.profile.settings).toEqual({...s.profile.settings,...old,vibration:enabled?'strong':'off'})
    expect(restored.undoProfile?.settings).toEqual(restored.profile.settings)
  })
  it('round-trips combinations, including an independent original marks preference',()=>{
    const s=fresh()
    Object.assign(s.profile.settings,{colors:'blueYellow',marks:false,largeText:true,leftHand:true,highContrast:true,vibration:'weak'})
    expect(decodeSave(encode(s)).profile.settings).toEqual(s.profile.settings)
  })
})
