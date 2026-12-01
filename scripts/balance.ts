import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { alchemists, type Alchemist } from '../src/core/model'
import { weekly } from '../src/core/calendar'
import { relics } from '../src/core/relics'
import { heats, writeMatrix, type Sample } from './balance-report'
import { simulate } from './simulate'

const runs = Number(process.argv[2] ?? 500)
const output = process.argv[3] ?? 'sim-report.md'
const seed = 20261201

if (!Number.isSafeInteger(runs) || runs < 1) throw Error('Invalid run count')

function sample(hero: Alchemist, heat: number, daily: boolean): Sample {
  let wins = 0
  const owned = relics.map(() => 0)
  const won = relics.map(() => 0)
  for (let i = 0; i < runs; i++) {
    // Daily challenges take their seed, character and special rule from the calendar.
    const day = daily ? new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10) : ''
    const row = simulate(i, seed, hero, heat, day ? weekly(day) : undefined, true, day)
    const win = Number(row.progress === 24)
    wins += win
    for (const id of row.owned) {
      owned[id]++
      won[id] += win
    }
  }
  return { hero, heat, daily, runs, wins, owned, won }
}
type Job = Pick<Sample, 'hero' | 'heat' | 'daily'>

function runJob(job: Job): Promise<Sample> {
  const args = ['--import', 'tsx', process.argv[1], String(runs), output, job.hero, String(job.heat)]
  if (job.daily) args.push('daily')
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let data = ''
    child.stdout.on('data', chunk => { data += chunk })
    child.on('error', reject)
    child.on('close', code => {
      if (code !== 0) {
        reject(Error('Simulation failed for ' + job.hero + ' at heat ' + job.heat + ' (exit ' + code + ')'))
        return
      }
      try { resolve(JSON.parse(data)) }
      catch (error) { reject(error) }
    })
  })
}

if (process.argv[4]) {
  const row = sample(process.argv[4] as Alchemist, Number(process.argv[5]), process.argv[6] === 'daily')
  console.log(JSON.stringify(row))
} else {
  const jobs: Job[] = alchemists.flatMap(hero => heats.map(heat => ({ hero, heat, daily: false })))
  jobs.push({ hero: alchemists[0], heat: 0, daily: true })
  const results: Sample[] = []
  async function work() {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const result = await runJob(job)
      results.push(result)
      console.log(job.hero, job.heat, job.daily ? 'daily' : '', result.wins, '/', runs)
    }
  }
  await Promise.all(Array.from({ length: Math.min(16, availableParallelism()) }, work))
  results.sort((a, b) =>
    Number(a.daily) - Number(b.daily) || alchemists.indexOf(a.hero) - alchemists.indexOf(b.hero) || a.heat - b.heat,
  )
  if (output.endsWith('.json')) writeFileSync(output, JSON.stringify(results))
  else writeMatrix(results, runs, output)
}
