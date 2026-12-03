import type { Mutation } from '../src/core/calendar'
import { advance, newRun } from '../src/core/game'
import { aiShop, aiStep, aiTravel } from '../src/core/ai'
import { nodeKind } from '../src/core/route'
import { hash, type NodeKind, type Alchemist } from '../src/core/model'
import { randomRelics } from '../src/core/relics'

export function simulate(
  index: number,
  seed: number,
  hero: Alchemist,
  heat: number,
  mutation?: Mutation,
  unlocked = false,
  daily = '',
  festival?: import('../src/core/model').Run['festival'],
  fusion = true,
) {
  const pool = unlocked ? randomRelics : undefined
  const r = newRun(hash(seed + '/' + index), hero, heat, daily, pool, false, mutation, festival)
  const offered = new Set<number>()
  const stops: NodeKind[] = []
  while (r.phase !== 'lost' && r.phase !== 'won') {
    if (r.phase === 'intro') r.phase = 'play'
    else if (r.phase === 'shop') {
      aiShop(r, (s) =>
        s.shop.forEach((o) => {
          if (o.kind === 'relic') offered.add(o.id)
        }),
        fusion,
      )
      advance(r)
    } else if (r.phase === 'play') aiStep(r)
    else {
      const selecting = r.phase === 'route'
      aiTravel(r, offered, fusion)
      if (selecting) stops.push(nodeKind(r))
    }
  }
  return {
    mutation, festival: festival?.id,
    stops,
    progress: r.phase === 'won' ? 24 : r.round,
    total: r.total,
    owned: r.owned,
    fusions: r.fusions ?? [],
    offered: [...offered],
    best: r.best,
    blooms: r.blooms ?? 0,
    blasts: r.blasts ?? 0,
    lines: r.lines,
    placements: r.placements,
  }
}
