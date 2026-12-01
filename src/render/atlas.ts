import type { NodeKind } from '../core/model'

export const siteColor: Record<NodeKind | 'origin', string> = {
  small: '#9bd5c3',
  large: '#9dd5ed',
  elite: '#eaa786',
  chest: '#f2d28c',
  camp: '#f1bb90',
  event: '#c7b1eb',
  boss: '#efac9e',
  shop: '#e9ca8e',
  origin: '#aae1cc',
}
const regions = ['#254849', '#324c58', '#235040', '#584339', '#454365', '#304f5a', '#374455', '#4c3a51']
const terrainGroups = [
  [-6, 38, 55, 40],
  [96, 37, 59, 34],
  [7, 98, 62, 36],
  [95, 104, 30, 28],
  [35, -6, 44, 18],
]
// Closed, nested contour lines, with the same coordinates at every screen size.
function terrain(floor: number) {
  return terrainGroups
    .map(([cx, cy, w, h], g) => {
      const points = (scale: number) =>
        Array.from({ length: 85 }, (_, i) => {
          const t = (2 * Math.PI * i) / 84
          const edge =
            1 +
            0.13 * Math.sin(3 * t + g + floor * 0.4) +
            0.07 * Math.cos(5 * t + g) +
            0.045 * Math.sin(8 * t)
          return (
            (cx + w * scale * edge * Math.cos(t)).toFixed(2) +
            ',' +
            (cy + h * scale * edge * Math.sin(t)).toFixed(2)
          )
        }).join(' ')
      return Array.from(
        { length: 8 },
        (_, i) =>
          '<polygon points="' +
          points(1 - i * 0.104) +
          '" fill="' +
          (i === 0 ? regions[(floor - 1) % 8] : 'none') +
          '" fill-opacity=".72" stroke="' +
          (i === 0 ? '#83aaa0' : '#80a69b') +
          '" stroke-opacity="' +
          (i === 0 ? '.43' : '.18') +
          '" stroke-width=".22"/>',
      ).join('')
    })
    .join('')
}
export function atlasPaper(floor: number) {
  const trees = [
    [4, 41],
    [9, 43],
    [13, 39],
    [7, 38],
    [88, 69],
    [92, 71],
    [95, 68],
    [90, 66],
    [7, 80],
    [12, 81],
  ]
    .map(([x, y]) => '<path d="M' + x + ' ' + y + 'l-1.3 2.6h.8l-1.2 1.9h3.4l-1.2-1.9h.8z"/>')
    .join('')
  return (
    '<svg class="map-paper" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="chart-grid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#c8ccac" opacity=".12" stroke-width=".19"/></pattern></defs>' +
    '<rect width="100" height="100" fill="#192f37"/>' +
    terrain(floor) +
    '<rect width="100" height="100" fill="url(#chart-grid)"/><g fill="#92bfa9" opacity=".40">' +
    trees +
    '</g>' +
    '<g fill="none" stroke="#a7bc9c" stroke-width=".32" opacity=".48"><path d="m4 19 3-4 2 2 3-5 5 7m-8-2 2-1 1 1 1-2m63 66 3-5 2 3 2-6 5 7m-7-1 2-2 1 1M85 28q2-1.5 4 0t4 0m-10 2q2-1.5 4 0t4 0M12 65q2-1 4 0t4 0"/></g><g transform="translate(10 90)" fill="none" stroke="#d6cb9e" stroke-width=".3" opacity=".68"><circle r="5.4"/><circle r="4.2"/><path d="M0-7 1.4-1 6 0 1.2 1.3 0 6-1.3 1.2-6 0-1.3-1z"/><path d="M0-7v7l1.4-1z" fill="#e5d7a4"/></g></svg>'
  )
}
export const nodeX = (depth: number, col: number) => (depth === 2 ? 50 : [19, 50, 81][col])
export const nodeY = (depth: number) => [70, 43, 16][depth]
export function trail(x: number, y: number, toX: number, toY: number, state: string) {
  const mid = (y + toY) / 2
  return (
    '<path class="trail ' +
    state +
    '" d="M' +
    x +
    ' ' +
    y +
    'C' +
    x +
    ' ' +
    mid +
    ' ' +
    toX +
    ' ' +
    mid +
    ' ' +
    toX +
    ' ' +
    toY +
    '"/>'
  )
}
const sealEmblems = [
  'm20 10 5 10-5 10-5-10z',
  'M26 12q-15 3-10 16-13-6-4-15 6-5 14-1z',
  'M12 24q1-10 17-14-1 13-14 17zm3 4 10-13',
  'm20 9 3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  'M10 17l6 2 4-9 4 9 6-2-4 10H14z',
  'M11 16l9-6 9 6-4 11-5 4-5-4zm0 0h18m-9-6v19',
  'M10 23q-1-12 14-11 12 3 5 10t-17 2m2-8 14 10',
  'M12 10h16l-2 6-5 4 6 6 1 4H12l1-5 6-5-6-5z',
  'm20 8 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z',
  'M10 22l-1-9 7 4 4-9 5 9 6-4-2 12H12zm3 6h14m-9-8 2-3 3 3-3 3z',
]
export function waymark(tier: number, hero: number, size = 42) {
  const color = ['#a1d8bc', '#e3bc7b', '#8adbe2', '#c1a0ef', '#f1a980', '#aed0a1', '#d6bf8e', '#98cbe0'][hero]
  const points = Array.from({ length: 6 }, (_, i) => {
    const t = (i * Math.PI) / 3
    return 20 + 13 * Math.sin(t) + ',' + (20 - 13 * Math.cos(t))
  }).join(' ')
  const stars = Array.from({ length: tier }, (_, i) => {
    const t = (i * Math.PI * 2) / tier
    return (
      '<circle cx="' +
      (20 + 17 * Math.sin(t)) +
      '" cy="' +
      (20 - 17 * Math.cos(t)) +
      '" r="1.2" fill="' +
      color +
      '"/>'
    )
  }).join('')
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" fill="#19242e" stroke="' +
    color +
    '" stroke-opacity=".4"/><polygon points="' +
    points +
    '" fill="none" stroke="' +
    color +
    '"/>' +
    stars +
    '<path d="' +
    sealEmblems[tier - 1] +
    '" stroke="' +
    color +
    '" stroke-linejoin="round" fill="' +
    color +
    '" fill-opacity=".26"/></svg>'
  )
}
