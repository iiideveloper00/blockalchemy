import { describe, expect, it } from 'vitest'
import { evaluate, nearestPlacement, newRun, place, startRound } from '../src/core/game'
import type { Tile } from '../src/core/model'

describe('tap placement', () => {
  const shapes = [
    ['1', 0, []], ['2x1', 1, []], ['1x2', 2, []], ['3x1', 3, []], ['1x3', 4, []],
    ['L', 5, [[63], [56]]], ['T', 12, [[56, 63], [0, 56]]], ['2x2', 13, []],
  ] as const
  for (const [name, shape, gaps] of shapes) for (const spin of [0, 1]) {
    for (const hit of [0, 7, 56, 63, 36]) {
      it(`${name} / ${spin * 90}° / ${hit}`, () => {
        const run = newRun(741)
        startRound(run)
        const tile: Tile = { id: 0, shape, spin, element: 1 }
        run.phase = 'play'
        run.tray = [tile, null, null]
        const pos = nearestPlacement(run, tile, hit % 8, hit >> 3)
        if (gaps[spin]?.some(gap => gap === hit)) {
          expect(pos).toBeNull()
          return
        }
        expect(pos).not.toBeNull()
        const preview = evaluate(run, tile, pos!.x, pos!.y)
        expect(preview.drop).toContain(hit)
        expect(place(run, 0, pos!.x, pos!.y)?.drop).toEqual(preview.drop)
        expect(run.board.flatMap((gem, i) => gem ? [i] : [])).toEqual([...preview.drop].sort((a,b) => a-b))
      })
    }
  }
  it('uses the same upper-left tie break for horizontal and vertical dominoes', () => {
    const run = newRun(741)
    const tile: Tile = { id: 0, shape: 1, spin: 0, element: 1 }
    expect(nearestPlacement(run, tile, 5, 6)).toEqual({ x: 5, y: 6 })
    expect(nearestPlacement(run, { ...tile, spin: 1 }, 5, 6)).toEqual({ x: 5, y: 6 })
  })
})
