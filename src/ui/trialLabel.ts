import { chapters } from '../i18n/modes'
import { scheduleForTrial, wordsFor } from './eventCatalog'
import { lng, tr } from './common'
export const trialChapterName = (id: number) => {
  const festival = scheduleForTrial(id)
  return festival ? wordsFor(festival).chapter[lng] : chapters[Math.floor(id/10)]?.[lng] ?? tr('trials')
}
export const trialNumber = (id: number) => id - (scheduleForTrial(id)?.firstTrial ?? Math.floor(id/10)*10) + 1

