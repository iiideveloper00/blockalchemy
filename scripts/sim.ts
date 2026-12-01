import { mutations, type Mutation } from '../src/core/calendar'
import { skyEvents } from '../src/i18n/progression'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { spawn } from 'node:child_process'
import { advance, newRun } from '../src/core/game'
import { aiShop, aiStep, aiTravel } from '../src/core/ai'
import { nodeKind } from '../src/core/route'
import { nodeText } from '../src/i18n/atlas'
import { alchemists, hash, type NodeKind, type Alchemist } from '../src/core/model'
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
const selected = arg('mutation', 'all')
if (!['all', 'none', ...mutations].includes(selected)) throw Error('Unknown mutation')
const variants: (Mutation | undefined)[] =
  selected === 'all' ? [undefined, ...mutations] : [selected === 'none' ? undefined : (selected as Mutation)]
function simulate(index: number, mutation?: Mutation) {
  const r = newRun(hash(seed + '/' + index), hero, heat, '', undefined, false, mutation)
  const offered = new Set<number>()
  const stops: NodeKind[] = []
  while (r.phase !== 'lost' && r.phase !== 'won') {
    if (r.phase === 'intro') r.phase = 'play'
    else if (r.phase === 'shop') {
      aiShop(r, (s) =>
        s.shop.forEach((o) => {
          if (o.kind === 'relic') offered.add(o.id)
        }),
      )
      advance(r)
    } else if (r.phase === 'play') aiStep(r)
    else {
      const selecting = r.phase === 'route'
      aiTravel(r, offered)
      if (selecting) stops.push(nodeKind(r))
    }
  }
  return {
    mutation,
    stops,
    progress: r.phase === 'won' ? 24 : r.round,
    total: r.total,
    owned: r.owned,
    offered: [...offered],
    best: r.best,
  }
}
type RecordRow = ReturnType<typeof simulate>
const start = Number(arg('offset', '0'))
if (process.argv.includes('--worker')) {
  console.log(
    JSON.stringify(variants.flatMap((m) => Array.from({ length: runs }, (_, i) => simulate(start + i, m)))),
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
  const all = chunks.flat()
  const data = all.filter((r) => r.mutation === variants[0]),
    wins = data.filter((r) => r.progress === 24).length
  const pct = (n: number, d = runs) => ((100 * n) / d).toFixed(1) + '%'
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
    '| 層 | 通過局數 | 累計通過率 |',
    '|---:|---:|---:|',
    ...layers.map((n, i) => '| ' + (i + 1) + ' | ' + n + ' | ' + pct(n) + ' |'),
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
    '## R03 校準',
    '',
    '沿用 1.63 層成長係數時，最初 500 局通關率為 9.2%。試調至 1.45 後達 45.8%。該批永動星盤持有組低於全體 22.3 個百分點，萬向儀高出 17.6 個百分點。據此為永動星盤的計分消除加入每補位 16 藥力，萬向儀開場減兩步，最終層成長係數採 1.48。下表為這次執行的結果。',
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
  writeFileSync(arg('out', 'sim-report.md'), report)
  console.log(layers.map((n) => pct(n)).join(' / '))
  console.log('Wins ' + wins + '/' + runs)
}
