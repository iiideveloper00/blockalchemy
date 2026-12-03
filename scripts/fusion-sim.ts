import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { alchemists } from '../src/core/model'
import { recipes } from '../src/core/fusion'
import { simulate } from './simulate'

function sample(hero: number, heat: number, fusion: boolean) {
  const n = heat === 0 ? 500 : 300
  let wins = 0, progress = 0, fused = 0, rare = 0
  const counts = recipes.map(() => 0)
  for (let i = 0; i < n; i++) {
    const r = simulate(i, 20261201, alchemists[hero], heat, undefined, true, '', undefined, fusion)
    wins += Number(r.progress === 24)
    progress += Math.min(8, Math.floor(r.progress / 3) + 1)
    fused += Number(r.fusions.length > 0)
    rare += Number(r.fusions.some(id => id >= 10))
    for (const id of r.fusions) counts[id]++
  }
  return { hero, heat, n, wins, progress, fused, rare, counts }
}

type Sample = ReturnType<typeof sample>
const [, script, mode, ...args] = process.argv
if (mode === '--row') {
  console.log(JSON.stringify(sample(Number(args[0]), Number(args[1]), args[2] === 'true')))
} else {
  const baseline = mode === '--baseline'
  const output = baseline ? args[0] : mode
  const jobs = alchemists.flatMap((_, hero) => [0, 5].map(heat => ({ hero, heat })))
  const rows: Sample[] = []
  async function work() {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const row = await new Promise<Sample>((resolve, reject) => {
        const child = spawn(process.execPath, ['--import', 'tsx', script, '--row',
          String(job.hero), String(job.heat), String(!baseline)], { stdio: ['ignore', 'pipe', 'inherit'] })
        let json = ''
        child.stdout.on('data', chunk => { json += chunk })
        child.on('error', reject)
        child.on('close', code => {
          if (code !== 0) reject(Error('Fusion simulation failed for ' + JSON.stringify(job)))
          else {
            try { resolve(JSON.parse(json)) }
            catch (error) { reject(error) }
          }
        })
      })
      rows.push(row)
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, work))
  rows.sort((a, b) => a.heat - b.heat || a.hero - b.hero)
  if (output) writeFileSync(output, JSON.stringify(rows, null, 2) + '\n')
  console.table(rows.map(({ hero, heat, n, wins, progress, fused, rare, counts }) => ({
    hero: alchemists[hero], heat, n, winRate: (100 * wins / n).toFixed(2),
    meanLayer: (progress / n).toFixed(2), fusionRate: (100 * fused / n).toFixed(2),
    meanFusions: (counts.reduce((sum, count) => sum + count, 0) / n).toFixed(3),
    rareRate: (100 * rare / n).toFixed(2), counts: counts.join(','),
  })))
}
