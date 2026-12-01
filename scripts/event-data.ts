import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Lexicon, Program, Schedule } from '../src/core/events/festival'
import type { Trial } from '../src/core/modes'

// The browser discovers the same directories with Vite. CLI simulations run directly under Node.
const root = 'src/core/events'
const read = <T>(path: string): T => JSON.parse(readFileSync(path,'utf8'))
export const eventSchedules = readdirSync(root,{withFileTypes:true})
  .filter(entry => entry.isDirectory())
  .map(entry => read<Schedule>(join(root,entry.name,'schedule.json')))
  .sort((a,b) => Date.parse(b.start)-Date.parse(a.start))
export const eventProgram = (event: Schedule) => read<Program>(join(root,event.slug,'program.json'))
export const eventTrials = (event: Schedule) => read<Trial[]>(join(root,event.slug,'trials.json'))
export const eventText = (event: Schedule) => read<Lexicon>('src/i18n/events/'+event.slug+'.json')

