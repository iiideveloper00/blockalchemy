import type { Trial } from '../core/modes'
import { saveKey, backupKey, TrialRulesPending } from '../core/journal'
import { loadPuzzles, scheduleForTrial } from './eventCatalog'

let trials: Trial[] | undefined
const special = new Map<number, Trial[]>()
export function trialAt(id: number) {
  if (!Number.isInteger(id)) return undefined
  const e = scheduleForTrial(id)
  const catalog = e ? special.get(e.id) : trials
  if (!catalog) throw new TrialRulesPending(id)
  return e ? catalog.find(t => t.id === id) : catalog[id]
}
function savedIds() {
  return [saveKey, backupKey].flatMap(key => {
    try {
      const id = JSON.parse(localStorage.getItem(key) || 'null')?.modes?.trial?.id
      return Number.isInteger(id) ? [id as number] : []
    } catch { return [] }
  })
}
export async function loadTrials(id?: number) {
  const ids = new Set(id === undefined ? [0, ...savedIds()] : [id])
  await Promise.all([...ids].map(async id => {
    const e = scheduleForTrial(id)
    if (!e) trials ??= (await import('../core/trialCatalog')).trialCatalog
    else if (!special.has(e.id)) special.set(e.id, await loadPuzzles(e))
  }))
}
export function savedTrialNeedsData() {
  return savedIds().some(id => { const e = scheduleForTrial(id); return e ? !special.has(e.id) : !trials })
}
