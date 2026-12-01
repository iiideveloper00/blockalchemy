import { afterEach, describe, expect, it, vi } from 'vitest'
import { hintCost, spendHint } from '../src/core/modes'
import { dayKey } from '../src/core/model'
import { weekly, seasonDate } from '../src/core/calendar'
import { checkSpace, newRun, normalizeMist, place, resolveRound, startRound } from '../src/core/game'
import { claim, decodeSave, encode, fresh, sync, visit } from '../src/core/profile'
import { claimStar, tierXP } from '../src/core/progression'
import { backupKey, SaveJournal, saveKey } from '../src/core/storage'
import { countRewards } from '../src/ui/rewards'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('台灣日曆與續局', () => {
  it.each([
    ['2026-12-06', '2026-12-07', 'aurora', 'mint', 0, 0],
    ['2026-12-31', '2027-01-01', 'cinder', 'cinder', 0, 1],
    ['2027-01-30', '2027-01-31', 'aurora', 'aurora', 1, 2],
  ] as const)('%s 23:59 跨午夜時保留原局配方與永久獎勵', (last, next, oldWeek, newWeek, oldSeason, newSeason) => {
    const midnight = Date.parse(next + 'T00:00:00+08:00')
    vi.useFakeTimers()
    vi.setSystemTime(midnight - 60000)
    expect(dayKey()).toBe(last)
    expect(weekly()).toBe(oldWeek)
    const s = fresh()
    visit(s)
    s.profile.sky.xp = tierXP
    expect(claimStar(s.profile, 0, oldSeason)).toBe(true)
    s.run = newRun(1, 'apprentice', 0, last, undefined, false, weekly())
    const previous = structuredClone(s.run)
    vi.setSystemTime(midnight)
    expect(dayKey()).toBe(next)
    expect(weekly()).toBe(newWeek)
    expect(seasonDate().season).toBe(newSeason)
    const loaded = decodeSave(encode(s))
    expect(visit(loaded)).toBe(2)
    expect(visit(loaded)).toBe(0)
    expect(loaded.profile.login.streak).toBe(2)
    expect(loaded.profile.sky.owned).toContain(2)
    expect(loaded.profile.sky.claimed).toEqual(oldSeason === newSeason ? [0] : [])
    expect(loaded.run).toEqual(previous)
    expect(newRun(99, 'witch', 10, last, undefined, false, weekly(last))).toEqual(previous)
    expect(newRun(1, 'apprentice', 0, next).seed).not.toBe(previous.seed)
    expect(loaded.profile.daily.played).toBe(false)
  })
  it('同步跨日商店時不把昨日最後一手列入今日任務', () => {
    const s = fresh('2026-12-31')
    const r = (s.run = newRun(42))
    startRound(r)
    r.phase = 'play'
    r.tray = [{ ...r.deck[0], shape: 0, spin: 0 }]
    place(r, 0, 0, 0)
    sync(s, '2026-12-31')
    expect(s.profile.daily.progress[1]).toBeGreaterThan(0)
    visit(s, '2027-01-01')
    sync(s, '2027-01-01')
    expect(s.profile.daily.progress[1]).toBe(0)
  })
  it('過期的任務面板不得領取昨日星砂', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T00:00:00+08:00'))
    const p = fresh('2026-12-31').profile
    p.daily.progress[0] = 100
    expect(claim(p, 0)).toBe(false)
    expect(p.sand).toBe(0)
  })
  it('拒絕非整數任務編號並保留錢包', () => {
    const p = fresh().profile
    expect(claim(p, 0.5)).toBe(false)
    expect(p.sand).toBe(0)
  })
})

function narrowGap() {
  const r = newRun(7, 'witch')
  startRound(r)
  r.phase = 'play'
  r.board.fill({ element: 4, piece: -1, born: 0 })
  r.board[0] = r.board[8] = null
  r.tray = [{ ...r.deck[1], shape: 1, spin: 0 }]
  return r
}
it('可免費旋轉放入的方塊保留鳳凰羽', () => {
  const r = narrowGap()
  r.items = ['phoenix']
  checkSpace(r)
  expect(r.items).toEqual(['phoenix'])
  expect(r.phase).toBe('play')
})
it('霧中揭露唯一能旋轉放入的方塊', () => {
  const r = narrowGap()
  r.boss = 'mist'
  r.tray.unshift({ ...r.deck[13], shape: 13, spin: 0 })
  normalizeMist(r)
  checkSpace(r)
  expect(r.tray[0]!.shape).toBe(1)
  expect(r.phase).toBe('play')
})
it('重複結算不重領關卡獎金或重擲貨架', () => {
  const r = newRun(77)
  startRound(r)
  r.phase = 'play'
  r.score = r.target
  resolveRound(r)
  const once = structuredClone(r)
  resolveRound(r)
  expect(r).toEqual(once)
  delete r.clearPending
  const shop = structuredClone(r)
  resolveRound(r)
  expect(r).toEqual(shop)
})
it('過期分頁在 pagehide 自動存檔時保留另一分頁的新進度與備份', () => {
  const data = new Map<string, string>()
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
  const open = () => new SaveJournal(() => store)
  const a = open(), initial = a.load()
  a.write(initial)
  const b = open(), latest = b.load()
  latest.profile.sand = 37
  b.write(latest)
  const slots = [data.get(saveKey), data.get(backupKey)]
  initial.visits.lastActive++
  expect(a.write(initial)).toBe(false)
  expect([data.get(saveKey), data.get(backupKey)]).toEqual(slots)
  expect(a.load().profile.sand).toBe(37)
})
it('玩家選擇減少動態時過關餘額保持結算值', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const querySelectorAll = vi.fn(() => [])
  countRewards({ closest: () => ({}), querySelectorAll } as unknown as HTMLElement, 1)
  expect(querySelectorAll).not.toHaveBeenCalled()
})

it('裝置時間回撥再回到今日時保留已領委託', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2027-01-01T10:00:00+08:00'))
  const s = fresh()
  visit(s)
  s.profile.daily.progress[0] = 100
  expect(claim(s.profile, 0)).toBe(true)
  vi.setSystemTime(new Date('2026-12-31T23:00:00+08:00'))
  const loaded = decodeSave(encode(s))
  visit(loaded)
  vi.setSystemTime(new Date('2027-01-01T11:00:00+08:00'))
  visit(loaded)
  expect(loaded.profile.daily.claimed[0]).toBe(true)
  expect(loaded.profile.login).toEqual(s.profile.login)
})
it('奇遇獎品引用不存在的方塊時回復有效備份', () => {
  const good = fresh()
  const corrupt = structuredClone(good)
  const r = (corrupt.run = newRun(34))
  r.route.rows[0][0] = 'event'
  r.route.path = [0]
  r.phase = 'event'
  r.route.event = 1
  r.route.outcome = 0
  r.route.finds = { relics: [], pieces: [900] }
  const store = { getItem: (key: string) => encode(key === saveKey ? corrupt : good), setItem: vi.fn() }
  const journal = new SaveJournal(() => store)
  expect(journal.load()).toEqual(good)
  expect(journal.issue).toBe('recovered')
})

it('試煉提示在日期回撥時沿用已使用的免費次數', () => {
  const { modes, profile } = fresh('2027-01-01')
  for (let i = 0; i < 2; i++) spendHint(modes, profile, '2027-01-01')
  expect(spendHint(modes, profile, '2026-12-31')).toBe(true)
  expect(modes.hints).toEqual({ day: '2027-01-01', used: 3 })
  expect(hintCost(modes, '2026-12-31')).toBe(1)
  expect(spendHint(modes, profile, '2027-01-01')).toBe(false)
  expect(spendHint(modes, profile, '2027-01-02')).toBe(true)
  expect(modes.hints.used).toBe(1)
})
