import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { alchemists, dailyHeroes, type Alchemist } from '../src/core/model'
import { relics } from '../src/core/relics'
import { heroText, relicText } from '../src/i18n/catalog'
import baseline from './balance-baseline.json'

export const matrixHeading = '## R10 煉金師 × 火候'
export const heats = [0, 2, 4, 6, 8, 10]

export type Sample = {
  hero: Alchemist
  heat: number
  daily: boolean
  runs: number
  wins: number
  owned: number[]
  won: number[]
}
const percent = (wins: number, runs: number) => (100 * wins / runs).toFixed(1) + '%'
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)

export function writeMatrix(samples: Sample[], runs: number, file: string) {
  const rows = samples.filter(row => !row.daily)
  const daily = samples.find(row => row.daily)!
  const total = runs * rows.length
  const previousRate = sum(Object.values(baseline.wins).flat()) / (Object.keys(baseline.wins).length * heats.length * baseline.runs)
  const rate = sum(rows.map(row => row.wins)) / total
  const items = relics.map(({ id, rarity }) => {
    const owners = sum(rows.map(row => row.owned[id]))
    const wins = sum(rows.map(row => row.won[id]))
    const previous = baseline.ownerWins[id] / baseline.owners[id]
    return { id, rarity, owners, wins, before: (previous - previousRate) * 100, after: (wins / owners - rate) * 100 }
  })
  const outliers = items.filter(it => Math.abs(it.before) >= 10 || Math.abs(it.after) >= 10)
  const delta = (value: number) => Number.isFinite(value) ? (value >= 0 ? '+' : '') + value.toFixed(1) : '—'
  const matrix = (before: boolean) => [
    '| 煉金師 | ' + heats.map(n => '火候 ' + n).join(' | ') + ' |',
    '|---|---:|---:|---:|---:|---:|---:|',
    ...(before ? dailyHeroes.map(hero => baseline.wins[hero]) :
      alchemists.map(hero => rows.filter(row => row.hero === hero).map(row => row.wins))).map((wins, i) => {
      return '| ' + heroText[i][0] + ' | ' + wins.map(w => percent(w, before ? baseline.runs : runs)).join(' | ') + ' |'
    }),
  ].join('\n')
  const body = [
    matrixHeading, '',
    '每格用同一組種子完成八層冒險。矩陣採全 72 件觸媒池，包含成就解鎖項目。上方的見習單角報告沿用新帳號觸媒池。調整前後均使用本輪角色 AI，平衡矩陣關閉首局輔助與每週異變。種子由 `hash("20261201/" + 局序)` 派生。', '',
    '### 調整前', '', 'R09（`c37721e`）規則，每格 500 局，共 24,000 局。勝場及持有組原始計數存於 [balance-baseline.json](scripts/balance-baseline.json)。', '', matrix(true), '',
    '### 調整後', '', '每格 ' + runs + ' 局，共 ' + total.toLocaleString('en-US') + ' 局。', '', matrix(false), '',
    '### 每日挑戰', '',
    '從台灣日期 2026-12-02 起，每個日期實際開一局，套用該日角色、日期種子、特殊規則和當週異變。調整前 ' +
      baseline.dailyWins + '/' + baseline.runs + '（' + percent(baseline.dailyWins, baseline.runs) + '），調整後 ' +
      daily.wins + '/' + runs + '（' + percent(daily.wins, runs) + '）。八種異變的獨立樣本見上方每週異變表。', '',
    '### 曾達 ±10 個百分點的觸媒', '',
    '| 觸媒 | 調整前差值 | 調整後差值 |', '|---|---:|---:|',
    ...outliers.map(it => '| ' + relicText[it.id][0] + ' | ' + delta(it.before) + ' | ' + delta(it.after) + ' |'), '',
    '### 全部觸媒的持有組勝率差', '',
    '每組以整局曾持有過該觸媒計數，包含起始、暫時與後來賣出的觸媒，一局每件只計一次。差值為持有組勝率減去同版完整矩陣的通關率（前 ' +
      (100 * previousRate).toFixed(1) + '%，後 ' + (100 * rate).toFixed(1) + '%）。有機會逛更多商店的對局較常取得稀有觸媒，這項觀察也受取得時機和角色影響。', '',
    '| 觸媒 | 前持有局 | 前勝率 | 前差值 | 後持有局 | 後勝率 | 後差值 |', '|---|---:|---:|---:|---:|---:|---:|',
    ...items.map(it => '| ' + relicText[it.id][0] + (it.rarity === 3 ? '（傳說）' : '') + ' | ' +
      baseline.owners[it.id] + ' | ' + percent(baseline.ownerWins[it.id], baseline.owners[it.id]) + ' | ' +
      delta(it.before) + ' | ' + it.owners + ' | ' + (it.owners ? percent(it.wins, it.owners) : '—') + ' | ' + delta(it.after) + ' |'), '',
  ].join('\n')
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : '# 火候平衡模擬'
  writeFileSync(file, previous.split(matrixHeading)[0].trimEnd() + '\n\n' + body)
}
