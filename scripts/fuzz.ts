import { eventProgram, eventSchedules, eventTrials } from './event-data'
import { activeAt, earn, reconcile, ruleFor } from '../src/core/events/festival'
import { mutations } from '../src/core/calendar'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { aiShop, aiStep, aiTravel, bestMove } from '../src/core/ai'
import {
  advance,
  chooseNode,
  legal,
  newRun,
  place,
  restoreSand,
  startRound,
  useItem,
  visible,
} from '../src/core/game'
import { accessible } from '../src/core/route'
import { encode, fresh, sync, type Save } from '../src/core/profile'
import { newZen, zenMove } from '../src/core/modes'
import { saveKey, SaveJournal } from '../src/core/storage'
import {
  alchemists,
  bosses,
  enchants,
  hash,
  pick,
  potions,
  random,
  shuffle,
  type Run,
} from '../src/core/model'
import { relics } from '../src/core/relics'
import { grant, slots } from '../src/core/shop'

const runs = Number(process.argv[2] ?? 10_000)
assert(Number.isSafeInteger(runs) && runs > 0)
const festival = eventSchedules[0]
const festivalProgram = eventProgram(festival)
const trialRules = eventSchedules.flatMap(eventTrials)
const day = '2026-12-01'
const heroes = new Set(),
  heats = new Set(),
  keepers = new Set(),
  catalysts = new Set(),
  encounters = new Set()
const failures = { exception: 0, stuck: 0, numeric: 0, save: 0 }
const examples: string[] = []
let steps = 0,
  reloads = 0,
  endless = 0,
  victories = 0
const calm = { sessions: 0, moves: 0, releases: 0, reloads: 0 }
class Fault extends Error {
  constructor(
    readonly kind: keyof typeof failures,
    detail: string,
  ) {
    super(detail)
  }
}
function verifySave(s: Save, date = day) {
  const raw = encode(s)
  const journal = new SaveJournal(
    () => ({ getItem: (key) => (key === saveKey ? raw : null), setItem() {} }),
    () => date,
    trialRules,
  )
  const loaded = journal.load()
  try {
    assert.deepStrictEqual(loaded, s)
  } catch (e) {
    throw new Fault('save', String(e).slice(0, 680))
  }
  return loaded
}
function checkpoint(r: Run, undo: Run | null) {
  const now = Date.parse(r.festival ? festival.start : day), date = new Date(now + 28800000).toISOString().slice(0,10)
  const s = fresh(date)
  if (r.festival) {
    reconcile(s.profile,festival,now)
    if (r.last) earn(s.profile,festival,festivalProgram,r.last,now)
  }
  s.run = r
  s.undo = undo
  if (undo) s.undoProfile = structuredClone(s.profile)
  sync(s, date)
  const loaded = verifySave(s,date)
  reloads++
  return loaded.run!
}
function legalDrops(r: Run) {
  const opts: { i: number; x: number; y: number }[] = []
  for (const [i, t] of r.tray.entries())
    if (t && visible(r, i)) {
      for (let c = 0; c < 64; c++) if (legal(r, t, c % 8, c >> 3)) opts.push({ i, x: c % 8, y: c >> 3 })
    }
  return opts
}
function fuzzZen(index: number) {
  const dice = { rng: hash('r06-calm/' + index) }
  let r = newZen(dice.rng)
  let lines = 0
  calm.sessions++
  for (let n = 1; n <= 200; n++) {
    const options = legalDrops(r)
    if (!options.length) throw new Fault('stuck', 'no move after moonlight release at turn ' + n)
    const { i, x, y } = pick(dice, options)
    const settled = zenMove(r, i, x, y)!
    lines += settled.res.lines.length
    if (settled.released.length) {
      const occupied = r.board.filter(Boolean).length + settled.released.length
      assert.equal(settled.released.length, Math.ceil(occupied / 2))
      calm.releases++
    }
    assert.equal(r.phase, 'play')
    assert.equal(r.lines, lines)
    assert.equal(r.total, 0)
    calm.moves++
    if (n % 50 === 0) {
      const s = fresh(day)
      s.modes.zen = r
      r = verifySave(s).modes.zen!
      calm.reloads++
    }
  }
}
// Exercise the public actions themselves. A bottle counts only if it leads to a playable tray.
function rescue(r: Run, undo: Run | null): Run | null {
  const rewound = restoreSand(r, undo)
  if (rewound) return rewound
  for (const [index, p] of r.items.entries()) {
    const count = p === 'turn' || p === 'pebble' ? 3 : ['bomb', 'chisel', 'hammer'].includes(p) ? 64 : 1
    for (let target = 0; target < count; target++) {
      const copy = structuredClone(r)
      if (!useItem(copy, index, target) || copy.phase !== 'play') continue
      if (bestMove(copy) || rescue(copy, null)) return copy
    }
  }
  return null
}
function fuzz(index: number) {
  const dice = { rng: hash('r06-fuzz/' + index) }
  let r = newRun(
    dice.rng,
    alchemists[index % 8],
    index % 11,
    '',
    relics.map((it) => it.id),
    index % 13 === 0,
    mutations[Math.floor(index / 11) % mutations.length],
    ruleFor(activeAt(eventSchedules, Date.parse(index % 2 ? festival.start : day))),
  )
  r.relics = shuffle(dice, r.pool)
    .slice(0, index % (slots(r) + 1))
    .map((id) => grant(id))
  r.items = shuffle(dice, potions).slice(0, index % 3)
  for (const p of r.deck) if (random(dice) < 0.3) p.enchant = pick(dice, enchants)
  heroes.add(r.hero)
  heats.add(r.heat)
  if (index % 8 === 3) {
    r.round = index % 64 === 3 ? 2050 : 23 + (index % 90)
    r.endless = true
    r.endlessBase = 4500
    endless++
    startRound(r)
  } else if (index % 5 === 1) {
    r.round = (index % 8) * 3 + 2
    r.order[index % 8] = bosses[index % bosses.length]
    r.route.path = [0, 0, 0]
    startRound(r)
  }
  const offered = new Set<number>()
  let undo: Run | null = null
  for (let action = 0; action < 6000; action++) {
    steps++
    if (![r.score, r.total, r.best, r.target, r.last?.mult ?? 0, r.last?.chips ?? 0].every(Number.isFinite))
      throw new Fault('numeric', 'round ' + r.round)
    r.relics.forEach((it) => catalysts.add(it.id))
    if (r.boss) keepers.add(r.boss)
    if (action % 29 === 7 || r.phase === 'lost' || r.phase === 'won') r = checkpoint(r, undo)
    if (r.phase !== 'play') undo = null
    if (r.phase === 'lost') return
    if (r.phase === 'won') {
      victories++
      if (index % 2) return
      advance(r)
      endless++
    } else if (r.phase === 'intro') r.phase = 'play'
    else if (r.phase === 'shop') {
      aiShop(r)
      advance(r)
    } else if (r.phase === 'route') {
      const options = r.route.rows[r.route.path.length].flatMap((_, i) => (accessible(r.route, i) ? [i] : []))
      if (!chooseNode(r, pick(dice, options))) throw new Fault('stuck', 'route')
    } else if (r.phase === 'play') {
      const opts = legalDrops(r)
      if (opts.length && index % 30 !== 0) {
        undo = r.items.includes('sand') ? structuredClone(r) : null
        const { i, x, y } = pick(dice, opts)
        if (!place(r, i, x, y, steps * 750)) throw new Fault('stuck', 'legal move rejected')
      } else if (opts.length || bestMove(r)) {
        undo = r.items.includes('sand') ? structuredClone(r) : null
        aiStep(r)
      } else {
        const recovered = rescue(r, undo)
        if (!recovered)
          throw new Fault('stuck', 'full board with ' + r.items.join(',') + ' at turn ' + r.turn)
        r = recovered
        undo = null
      }
    } else {
      if (r.phase === 'event') encounters.add(r.route.event)
      aiTravel(r, offered)
    }
  }
  throw new Fault('stuck', 'action limit')
}
for (let i = 0; i < runs; i++) {
  try {
    fuzz(i)
    if (i % 20 === 0) fuzzZen(i / 20)
  } catch (e) {
    const kind = e instanceof Fault ? e.kind : 'exception'
    failures[kind]++
    if (examples.length < 16) examples.push('seed index ' + i + ' (' + kind + ') ' + String(e))
  }
}
const report = `# 核心壓力測試

可重現種子為 \`hash("r06-fuzz/" + 局序)\`，局序自 0 起算。每局使用遊戲的航圖、商店、落子與結算函式。每 30 局有一局採貪婪 AI，其餘隨機選擇合法落點。另從鍋主關及無盡局面起跑，含極深層邊界。

| 指標 | 結果 |
| --- | ---: |
| 輪替異變種類 | ${new Set(Array.from({length: runs}, (_, i) => mutations[Math.floor(i / 11) % mutations.length])).size} |
| 局數 | ${runs} |
| 活動期間開局 | ${Math.floor(runs / 2)} |
| 狀態轉移檢查 | ${steps} |
| 完整存檔嚴格比對 | ${reloads} |
| 煉金師／火候／鍋主／觸媒／奇遇種類 | ${heroes.size}／${heats.size}／${keepers.size}／${catalysts.size}／${encounters.size} |
| 無盡開局或進入無盡次數 | ${endless} |
| 勝利結算次數 | ${victories} |
| 另測慢煉場次／落子／半盤消散／完整存檔比對 | ${calm.sessions}／${calm.moves}／${calm.releases}／${calm.reloads} |
| 例外 | ${failures.exception} |
| 卡死 | ${failures.stuck} |
| 非有限數值 | ${failures.numeric} |
| 存檔差異 | ${failures.save} |
`
if (runs >= 10000) writeFileSync('fuzz-report.md', report + examples.join('\n'))
console.log(report, examples.join('\n'))
if (Object.values(failures).some(Boolean)) process.exitCode = 1
