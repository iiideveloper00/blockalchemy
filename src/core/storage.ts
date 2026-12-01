import { Journal, type Store } from './journal'
import { trialCatalog } from './trialCatalog'
import { dayKey } from './model'

export { saveKey, backupKey } from './journal'
/** Synchronous journal for tools that already have the complete trial catalogue in memory. */
export class SaveJournal extends Journal {
  constructor(store: () => Store, today = dayKey) {
    super(store, today, id => trialCatalog[id])
  }
}
