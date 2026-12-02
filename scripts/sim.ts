import { eventSchedules, eventText } from './event-data'
import { ruleFor } from '../src/core/events/festival'
import { matrixHeading } from './balance-report'
import { simulate } from './simulate'
import { mutations, weekly, type Mutation } from '../src/core/calendar'
import { skyEvents } from '../src/i18n/progression'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { spawn } from 'node:child_process'
import { nodeText } from '../src/i18n/atlas'
import { alchemists, dayKey, type Alchemist } from '../src/core/model'
import { relics } from '../src/core/relics'
import { relicText } from '../src/i18n/catalog'
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf('--' + name)
  return i < 0 ? fallback : process.argv[i + 1]
}
const runs = Number(arg('runs', '500')),
  heat = Number(arg('heat', '0')),
  seed = Number(arg('seed', '20261201')),
  hero = arg('alchemist', 'apprentice') as Alchemist
if (
  !Number.isInteger(runs) ||
  runs < 1 ||
  !Number.isInteger(heat) ||
  heat < 0 ||
  heat > 10 ||
  !alchemists.includes(hero) ||
  !Number.isInteger(seed)
)
  throw Error('Invalid simulation arguments')
const eventSlug = arg('event', eventSchedules[0].slug)
const festival = eventSchedules.find(e => e.slug === eventSlug)
if (!festival) throw Error('Unknown event: ' + eventSlug)
const name = eventText(festival).name[0]
const eventDays = Math.ceil((Date.parse(festival.end) - Date.parse(festival.start)) / 86400000)
const selected = arg('mutation', 'all')
if (!['all', 'none', ...mutations].includes(selected)) throw Error('Unknown mutation')
const variants: (Mutation | undefined)[] =
  selected === 'all' ? [undefined, ...mutations] : [selected === 'none' ? undefined : (selected as Mutation)]
type RecordRow = ReturnType<typeof simulate>
const start = Number(arg('offset', '0'))
if (process.argv.includes('--worker')) {
  console.log(
    JSON.stringify([...variants.flatMap((m) => Array.from({ length: runs }, (_, i) => simulate(start + i, seed, hero, heat, m))),
      ...Array.from({ length: runs }, (_, i) => simulate(start + i, seed, hero, heat, undefined, false, '', ruleFor(festival))),
      ...Array.from({ length: runs }, (_, i) => {
        const day = dayKey(Date.parse(festival.start) + ((start+i) % eventDays) * 86400000)
        return simulate(start + i, seed, hero, heat, weekly(day), false, '', ruleFor(festival))
      })]),
  )
} else {
  const workers = Math.min(8, availableParallelism(), runs)
  const chunks = await Promise.all(
    Array.from(
      { length: workers },
      (_, w) =>
        new Promise<RecordRow[]>((resolve, reject) => {
          const lo = Math.floor((runs * w) / workers),
            hi = Math.floor((runs * (w + 1)) / workers)
          const sub = spawn(
            process.execPath,
            [
              '--import',
              'tsx',
              process.argv[1],
              '--worker',
              '--event', eventSlug,
              '--mutation',
              selected,
              '--runs',
              String(hi - lo),
              '--offset',
              String(lo),
              '--seed',
              String(seed),
              '--heat',
              String(heat),
              '--alchemist',
              hero,
            ],
            { stdio: ['ignore', 'pipe', 'inherit'] },
          )
          let data = ''
          sub.stdout.on('data', (chunk) => (data += chunk))
          sub.on('error', reject)
          sub.on('close', (c) => {
            if (c === 0) {
              try {
                resolve(JSON.parse(data))
              } catch (e) {
                reject(e)
              }
            } else reject(Error('Worker exit ' + c))
          })
        }),
    ),
  )
  const festivalRuns = chunks.flat().filter(r => r.festival === festival.id)
  const festivalWins = festivalRuns.filter(r => !r.mutation && r.progress === 24).length
  const liveWins = festivalRuns.filter(r => r.mutation && r.progress === 24).length
  const all = chunks.flat().filter(r => !r.festival)
  const data = all.filter((r) => r.mutation === variants[0]),
    wins = data.filter((r) => r.progress === 24).length
  const pct = (n: number, d = runs) => ((100 * n) / d).toFixed(1) + '%'
  const averageBest = Math.round(data.reduce((sum, r) => sum + r.best, 0) / data.length)
  const feature = hero === 'gardener' ? 'blooms' : hero === 'sapper' ? 'blasts' : undefined
  const activations = feature ? data.map(r => r[feature]).sort((a, b) => a - b) : []
  const summary = feature
    ? (feature === 'blooms' ? '每局開花數' : '每局引爆數') +
      '（平均／最少／P10／中位數／P90／最多）' +
      [ (activations.reduce((sum, n) => sum + n, 0) / activations.length).toFixed(2),
        ...[0, .1, .5, .9, 1].map(p => activations[Math.floor(p * (activations.length - 1))]) ].join('／')
    : ''
  const layers = Array.from({ length: 8 }, (_, i) => data.filter((r) => r.progress >= (i + 1) * 3).length)
  const fails = Array.from({ length: 24 }, (_, i) => ({
    i,
    n: data.filter((r) => r.progress === i).length,
  })).sort((a, b) => b.n - a.n)
  const report = [
    '# 火候平衡模擬',
    '',
    '局數 ' + runs + ' · 火候 ' + heat + ' · 煉金師 ' + hero + ' · 起始種子 ' + seed,
    '',
    '平均整局分數 ' +
      Math.round(data.reduce((n, r) => n + r.total, 0) / runs) +
      '，通關 ' +
      wins +
      ' 局（' +
      pct(wins) +
      '）。',
    '',
    '平均最高一手：' + averageBest,
    ...(summary ? [summary] : []),
    '',
    '| 層 | 通過局數 | 累計通過率 |',
    '|---:|---:|---:|',
    ...layers.map((n, i) => '| ' + (i + 1) + ' | ' + n + ' | ' + pct(n) + ' |'),
    '',
    name + '活動組（同種子、開啟活動規則）通關 ' + festivalWins + '/' + runs + '（' + pct(festivalWins) + '）。',
    '依序輪用活動期間各台灣日期，疊加當週異變的冒險通關 ' + liveWins + '/' + runs + '（' + pct(liveWins) + '）。',
    '',
    '## 每週異變',
    '',
    '各組採相同種子與 AI，各自跑完整冒險。',
    '',
    '| 規則 | 局數 | 通關 | 通關率 |',
    '|---|---:|---:|---:|',
    ...variants.map((m) => {
      const wins = all.filter((r) => r.mutation === m && r.progress === 24).length
      return '| ' + (m ? skyEvents[m][0] : '基準') + ' | ' + runs + ' | ' + wins + ' | ' + pct(wins) + ' |'
    }),
    '',
    '## 路線選擇',
    '',
    '| 航點 | 造訪次數 |',
    '|---|---:|',
    ...Object.entries(nodeText).map(
      ([kind, label]) =>
        '| ' +
        label[0] +
        ' | ' +
        data.reduce((n, r) => n + r.stops.filter((k) => k === kind).length, 0) +
        ' |',
    ),
    '',
    '## 最常失敗的關卡',
    '',
    '| 層／航點序 | 失敗局數 |',
    '|---|---:|',
    ...fails
      .filter((x) => x.n)
      .slice(0, 5)
      .map(({ i, n }) => '| ' + (1 + Math.floor(i / 3)) + '／' + ((i % 3) + 1) + ' | ' + n + ' |'),
    '',
    '## R03 校準紀錄',
    '',
    '沿用 1.63 層成長係數時，最初 500 局通關率為 9.2%。試調至 1.45 後達 45.8%。該批永動星盤持有組低於全體 22.3 個百分點，萬向儀高出 17.6 個百分點。據此為永動星盤的計分消除加入每補位 16 藥力，萬向儀開場減兩步，R03 當時採用 1.48 層成長係數。本輪調整見文末全角色矩陣，下表為本次單角色與火候的抽樣。',
    '',
    '## 觸媒與通關率',
    '',
    '每層選兩次岔路，鍋主必經。AI 依金幣、持有欄位及袋大小評估路線。出現率以商店、寶箱與菁英獎勵曾陳列此觸媒的局數計算，持有率包含起始觸媒。勝率差為持有組與全體的百分點差，包含取得時機與商店策略的影響。未解鎖的觸媒不進入初始池。',
    '',
    '| 觸媒 | 出現率 | 持有率 | 持有組勝率 | 勝率差（百分點） |',
    '|---|---:|---:|---:|---:|',
    ...relics.map(({ id }) => {
      const owners = data.filter((r) => r.owned.includes(id)),
        w = owners.filter((r) => r.progress === 24).length
      return (
        '| ' +
        relicText[id][0] +
        ' | ' +
        pct(data.filter((r) => r.offered.includes(id)).length) +
        ' | ' +
        pct(owners.length) +
        ' | ' +
        (owners.length ? pct(w, owners.length) : '—') +
        ' | ' +
        (owners.length ? (100 * (w / owners.length - wins / runs)).toFixed(1) : '—') +
        ' |'
      )
    }),
    '',
  ].join('\n')
  const file = arg('out', 'sim-report.md')
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : ''
  const matrix = previous.indexOf(matrixHeading)
  writeFileSync(file, matrix < 0 ? report : report.trimEnd() + '\n\n' + previous.slice(matrix))
  console.log(layers.map((n) => pct(n)).join(' / '))
  console.log('Wins ' + wins + '/' + runs)
  console.log('Average best hand: ' + averageBest)
  if (summary) console.log(summary)
}
