import type { Trial } from '../core/modes'
import { saveKey, backupKey, TrialRulesPending } from '../core/journal'

let trials: Trial[] | undefined
export function trialAt(id: number) {
  if (!trials) throw new TrialRulesPending()
  return trials[id]
}
export async function loadTrials() {
  trials ??= (await import('../core/trialCatalog')).trialCatalog
}
// Saved attempts need their original rules during journal validation, including backup recovery.
export function savedTrialNeedsData() {
  if (trials) return false
  return [saveKey, backupKey].some(key => {
    try { return !!JSON.parse(localStorage.getItem(key) || 'null')?.modes?.trial }
    catch { return false }
  })
}
