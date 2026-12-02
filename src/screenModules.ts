import { loadNewAlchemists } from './render/alchemists'
import { loadTrials, savedTrialNeedsData } from './ui/lazyTrials'

export let festivalView: typeof import('./ui/festival')
export async function loadFestivalView() { festivalView ??= await import('./ui/festival') }
export let journey: typeof import('./journey')
export let progression: typeof import('./ui/progression')
export let collection: typeof import('./ui/collections')
export let preferences: typeof import('./ui/preferences')
export let modes: typeof import('./ui/modes')
const loadJourney = async () => { journey ??= await import('./journey') }
const loadProgression = async () => { progression ??= await import('./ui/progression') }
const loadCollection = async () => { collection ??= await import('./ui/collections') }
const loadModes = async () => { modes ??= await import('./ui/modes') }

export async function prepareAction(a: string) {
  const needs: Promise<unknown>[] = []
  if (['new', 'replace', 'codex', 'decorateWorkshop', 'opponents', 'restoreBackup'].includes(a)) needs.push(loadNewAlchemists())
  if (a === 'festival') needs.push(loadFestivalView())
  if (['new', 'daily', 'replace', 'resume', 'learn', 'zen', 'openTrial', 'trialReset', 'acceptDuel', 'rankWeekPlay', 'rankWeekConfirm'].includes(a)) needs.push(loadJourney())
  if ((a === 'settings' || a === 'stats') && !preferences) needs.push(import('./ui/preferences').then(module => { preferences = module }))
  if (['road', 'looks', 'weekly', 'runWeek', 'stamp', 'titles', 'wearLook'].includes(a)) needs.push(loadProgression())
  if (['codex', 'awards', 'tasks', 'wearLook'].includes(a)) needs.push(loadCollection())
  if (['trials', 'zen', 'openTrial', 'trialReset','acceptDuel'].includes(a)) needs.push(loadModes())
  if (['openTrial', 'trialReset'].includes(a) || (['settings','backup','restoreBackup'].includes(a) && savedTrialNeedsData())) needs.push(loadTrials())
  await Promise.all(needs)
}

export function warmScreens() {
  return Promise.allSettled([import('./ui/preferences'), loadJourney(), loadProgression(), loadCollection(), loadModes(), loadTrials(), import('./render/shareCard')])
}
