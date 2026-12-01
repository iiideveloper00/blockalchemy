import type { Point, Tile } from './model'
const designs = [
  '#',
  '##',
  '#/#',
  '###',
  '#/#/#',
  '##/#.',
  '##/.#',
  '#./##',
  '.##/##.',
  '##./.##',
  '####',
  '#/#/#/#',
  '###/.#.',
  '##/##',
  '#./#./##',
  '###/#..',
  '#####',
  '#../#../###',
  '###/..#/..#',
  '.#./###/.#.',
]
export type Shape = { cells: Point[]; w: number; h: number; bar: boolean; rows: number[] }
function make(cells: Point[]): Shape {
  const w = 1 + Math.max(...cells.map((p) => p[0])),
    h = 1 + Math.max(...cells.map((p) => p[1]))
  const rows = Array<number>(h).fill(0)
  for (const [x, y] of cells) rows[y] |= 1 << x
  return { cells, w, h, bar: w === 1 || h === 1, rows }
}
export const shapes = designs.map((d) => {
  const points: Point[] = []
  d.split('/').forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === '#') points.push([x, y])
    }),
  )
  const all: Shape[] = []
  for (let flip = 0; flip < 2; flip++) {
    let shape = make(points)
    if (flip) shape = make(shape.cells.map(([x, y]) => [shape.w - 1 - x, y]))
    for (let k = 0; k < 4; k++) {
      all.push(shape)
      shape = make(shape.cells.map(([x, y]) => [shape.h - 1 - y, x]))
    }
  }
  return all
})
export function form(tile: Tile, mirror = false) {
  return shapes[tile.shape][(tile.spin % 4) + (mirror ? 4 : 0)]
}
