import { newRun, startRound } from './game'
import type { Element, Run } from './model'

export const lessonDrops = [
  [46, 47],
  [19, 20, 27, 28],
  [45, 46, 47],
]

// The third exercise continues the second board after its double clear.
export function lesson(step: number, previous?: Run | null) {
  const r = step === 2 && previous?.last?.lines.length === 2 ? previous : newRun(12)
  if (r.phase === 'route') startRound(r)
  if (step > 0 && previous && r !== previous) r.score = previous.score
  r.phase = 'play'
  r.target = 99999
  r.items = []
  const fill = (i: number, element: Element) => {
    r.board[i] = { element, born: 0, piece: -1 }
  }
  if (step === 0) {
    for (let i = 40; i < 46; i++) fill(i, 1)
    fill(32, 2)
  } else {
    if (step === 1) {
      for (let i = 16; i < 32; i++) if (!lessonDrops[1].includes(i)) fill(i, i < 24 ? 3 : 0)
    }
    for (let i = 40; i < 45; i++) fill(i, 2)
    if (step === 2) r.combo = 1
  }
  const shape = [1, 13, 3][step],
    element = ([1, 3, 2] as const)[step]
  r.tray = [{ id: 0, shape, element, spin: 0 }, null, null]
  return r
}
