import assert from 'node:assert/strict'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { measureTextDensity } from './text-density'

type ScreenText = { id: string; lang: string } & ReturnType<typeof measureTextDensity>

// These screens are opened explicitly to read an individual rule, item, or condition.
const reading = new Set(['modeInfo', 'weekly', 'feastMilestone', 'feastDaily', 'feastRule', 'offer', 'inspectDeal'])
const home = new Set(['home', 'welcome', 'festival-home', 'festival-resume', 'festival-preview'])
const exclusion = (id: string) => home.has(id) ? 'Core navigation' : reading.has(id) || id === 'stats' ? 'Optional reading' : ''

export function textReport(after: ScreenText[], round = 'r20') {
  const before: ScreenText[] = JSON.parse(readFileSync('docs/audit/r20-text-before.json','utf8'))
  const screenshots = new Set([...home, 'stats', 'pause'])
  const misses: string[] = []
  const lines = ['# ' + (round === 'r20' ? 'R20b' : round.toUpperCase()) + ' — Visible text at 390 × 844', '',
    'An asterisk marks an R20 reduction target that still has a 40% requirement. R20b exempts core home navigation and records without adding new targets.']
  for (const lang of ['zh', 'en']) {
    const original = before.filter(row=>row.lang===lang)
    const current = after.filter(row=>row.lang===lang)
    assert.deepEqual(original.map(e=>e.id).sort(),current.map(e=>e.id).sort())
    const top = new Set(original.filter(e=>!reading.has(e.id)).slice(0,10).filter(e=>!exclusion(e.id)).map(e=>e.id))
    const total = (list: ScreenText[]) => list.reduce((n,e)=>n+e.count,0)
    const percent = (a:number,b:number) => a ? (a-b)*100/a : 0
    lines.push('', `## ${lang} — ${total(original)} → ${total(current)} (${percent(total(original),total(current)).toFixed(1)}%)`,
      '', '| Baseline rank | Screen | Before | After | Reduction | After rank | Exclusion |', '| ---: | --- | ---: | ---: | ---: | ---: | --- |')
    for (const [i, old] of original.entries()) {
      const rank = current.findIndex(e=>e.id===old.id)
      const count = current[rank].count
      const pct = percent(old.count,count)
      lines.push(`| ${i+1} | ${old.id}${top.has(old.id) ? ' *' : ''} | ${old.count} | ${count} | ${pct.toFixed(1)}% | ${rank+1} | ${exclusion(old.id)} |`)
      if (top.has(old.id)) {
        screenshots.add(old.id)
        if (pct < 40) misses.push(`${lang}/${old.id}: ${old.count} → ${count} (${pct.toFixed(1)}%)`)
      }
    }
  }
  lines.push('')
  writeFileSync('docs/audit/'+round+'-text-ranking.md',lines.join('\n'))
  for (const id of round === 'r20' ? screenshots : []) {
    for (const stage of ['before','after']) {
      const from = '.qa/r20-text/text-' + stage + '/' + id + '.png'
      const to = 'docs/screenshots/r20-' + stage + '-' + id + '.png'
      // Later QA runs can reuse the checked-in R19 captures.
      if (stage === 'after' || (id !== 'home' && existsSync(from))) copyFileSync(from,to)
    }
  }
  assert.deepEqual(misses, [], 'Every selected screen must reduce visible text by at least 40%')
}
