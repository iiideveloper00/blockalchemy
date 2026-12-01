import { Journal, type Store } from './journal'
import type { Trial } from './modes'
import { trialCatalog } from './trialCatalog'
import { dayKey } from './model'

export { saveKey, backupKey } from './journal'
/** Synchronous journal for tools that already have the complete trial catalogue in memory. */
export class SaveJournal extends Journal {
  constructor(store: () => Store, today = dayKey, eventTrials: Trial[] = []) {
    super(store, today, id => trialCatalog[id] ?? eventTrials.find(t => t.id === id))
  }
}
