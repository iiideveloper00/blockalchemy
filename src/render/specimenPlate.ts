import { brass, ink, oval, path, svg } from './engraving'

export type Die = [string, string, string, string]
export const rotationVial: Die = [
  '#88b8aa',
  'M24 5h17v8l-3 4 1 8q20 10 12 24-5 9-21 8Q8 55 11 40q1-9 14-16l1-9-3-3Z',
  'M16 38q7-6 16-2t16-2q8 16-13 19-19 1-19-15Z',
  'm25 16 13-1m-16 27q3-8 15-5l3 3m-1-5 1 6-6-1',
]
export function drawSpecimen([color, body, inlay, etch]: Die, size: number, enchant = false) {
  return svg(
    '0 0 64 64',
    oval(32, 58, 23, 3, '#12202b') +
      path(body, color, ink, 2.4) +
      path(body, 'url(#plate-enamel)', brass, 1.15) +
      path(inlay, enchant ? '#eee0b5' : color, ink, 1.2) +
      path(inlay, 'url(#plate-metal)') +
      path(etch, 'none', brass, 1.4),
    size,
    'specimen',
  )
}
