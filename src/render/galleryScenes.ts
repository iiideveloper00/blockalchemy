import { figure } from './alchemists'
import { labArt } from './cauldron'
import { brass, dial, group, ink, metal, oval, path, sparkle, stone } from './engraving'
import { specimen } from './specimens'
import { foliage, goldLine, landscape, lantern, placeArt, scene } from './scenes'

export function stall() {
  const stripes = Array.from({ length: 11 }, (_, i) => {
    const x = i * 34 - 6
    return (
      path(`M${x + 7} 4h28l6 32q-11 15-33 3Z`, i % 2 ? '#385d61' : '#b47e5b', ink, 1.4) +
      path(`M${x + 11} 6l-4 28q12 4 24 0`, 'none', brass, 0.8)
    )
  }).join('')
  let wares = ''
  for (const [i, x, y, w, h] of [
    [0, 28, 54, 34, 43],
    [2, 67, 61, 29, 36],
    [6, 109, 61, 29, 34],
    [7, 236, 56, 30, 39],
    [1, 275, 61, 27, 36],
    [4, 307, 55, 31, 42],
  ])
    wares += placeArt(specimen('potion', i, w), x, y, w, h)
  return scene(
    '0 0 360 112',
    landscape(360, 108) +
      path('M0 5h360v98H0Z', '#21293799') +
      path('M9 0h6v110H9Zm334 0h7v110h-7Z', metal, ink) +
      lantern(31, 42, 0.73) +
      lantern(322, 41, 0.62) +
      placeArt(figure(2, 92), 126, 20, 107, 114) +
      group('scale(1 .8)', stripes) +
      wares +
      path('M0 95q190 5 360-1v18H0Z', '#664d42', brass) +
      path('M6 101h347m-314 6 45-1m146 0 52 1', 'none', '#bb956d', 0.9) +
      path('m156 97 26 2 22-2-21 14Z', '#46877b', brass),
    'market-landscape',
  )
}
export function chamber(subject: string, tone: string, variant = 'portrait') {
  const arch =
    path(
      'M5 227V72Q7 34 64 11h232q52 20 59 62v154h-6V75q-5-36-56-57H66Q19 36 12 75v152Z',
      '#3d4147',
      goldLine,
      0.7,
    ) + path('M24 207v-77m313 77v-77M7 89l16 11v19L7 108m346-19-16 11v19l16-11', 'none', goldLine, 0.8)
  const base =
    landscape(360, 225) +
    `<rect width="360" height="225" fill="${tone}" opacity=".12"/>` +
    oval(180, 104, 89, 89, '#212b3b66', goldLine, 0.7) +
    dial(180, 104, 83, tone) +
    arch +
    path('M0 206q96-28 180-15t180 7v27H0Z', '#25333a') +
    foliage(19, 213, 0.7) +
    foliage(323, 213, 0.69)
  if (variant === 'keeper')
    return scene('0 0 360 225', base + placeArt(subject, 83, 9, 194, 207), 'portrait-landscape')
  return scene(
    '0 0 360 278',
    group('scale(1 1.24)', base) +
      placeArt(subject, 78, 9, 204, 252) +
      lantern(26, 66, 0.67) +
      lantern(333, 66, 0.67),
    'portrait-landscape',
  )
}
export function outcome(state: 'clear' | 'won' | 'lost', hero?: number) {
  const win = state !== 'lost'
  const rays = Array.from({ length: 20 }, (_, i) =>
    group(
      'rotate(' + (-82 + i * 8.5) + ' 210 140)',
      path('m206 134 1-95 4-25 2 119Z', i % 2 ? '#e7c07a66' : '#fff1b244'),
    ),
  ).join('')
  const spill =
    path(
      'M145 141q24-14 53-3t49-3q24-4 28 7-1 18-9 16-3-9-7-5-3 4-1 20 1 16-7 16-6 0-4-12 2-19-6-18-7 4-5 11 0 8-5 6-4-1-4-12 0-10-9-10-17 4-26-2-14-5-18 2-3 4-2 15 1 9-5 9-4-1-4-10 1-14-6-15-7-2-6-12Z',
      '#9c8db0',
      '#e6c7d7',
      1.4,
    ) +
    oval(248, 205, 3, 4, '#bd9bb8') +
    oval(248, 224, 22, 4, '#aa88a1', '#d7b4c7')
  const fountain =
    path(
      'M194 140q25-25 1-51-17-20-3-39-2 19 17 35 15 13 6 37 24-32 12-60 24 28 4 62 21-9 32-28-6 31-33 44Z',
      '#ffe6a88c',
    ) +
    path('M203 138q22-17 6-37-18-19-11-36-1 18 15 32 12 14 6 30 19-13 22-34-1 30-21 47Z', '#ffeab7') +
    path(
      'M175 137q-7-47-41-53m105 48q30-51 66-52m-105 43q-6-53-36-73m64 52q17-44 43-56',
      'none',
      '#ebc27c',
      1.2,
    ) +
    [
      [-1, 136, 78],
      [1, 255, 48],
      [1, 282, 84],
      [-1, 165, 47],
      [1, 221, 33],
    ]
      .map(([d, x, y]) => group('rotate(' + d * 18 + ' ' + x + ' ' + y + ')', stone(x, y, 5, 2)))
      .join('')
  const magic = win
    ? (state === 'won' ? fountain : '') +
      rays +
      Array.from({ length: 26 }, (_, i) =>
        sparkle(131 + ((i * 31) % 159), 22 + ((i * 23) % 111), 2 + (i % 4), i % 2 ? '#fff0ac' : '#dfb570'),
      ).join('')
    : ''
  const pot = labArt()
    .replace('<svg class="lab-art"', '<svg x="-13" y="-2" width="386" height="238"')
    .replace('<g class="crystals">', magic + '<g class="crystals" opacity="' + (win ? '1' : '.24') + '">')
    .replace('class="vapour"', 'class="vapour" opacity="' + (win ? '.65' : '.85') + '"')
    .replace('#87e4c1', win ? '#ffcf7e' : '#dfb1c9')
    .replace(
      '<g class="brew-bubbles" fill="#9fe5c9">',
      '<g class="brew-bubbles" fill="' + (win ? '#ffe09b' : '#d6abc2') + '">',
    )
    .replaceAll('#76e2c5', win ? '#ffcb70' : '#ba8db8')
    .replaceAll('#3ba99c', win ? '#c78b42' : '#987a9d')
    .replace('</svg>', (win ? '' : spill) + '</svg>')
  return scene(
    '0 0 360 232',
    landscape(360, 232) +
      path('M0 0h360v232H0Z', win ? '#4d313033' : '#221c3b55') +
      pot +
      (hero === undefined ? '' : placeArt(figure(hero, 120, win ? 'victory' : 'tense'), 23, 83, 112, 142)) +
      foliage(15, 226, 0.9) +
      foliage(338, 224, 0.7),
    'outcome-landscape',
  )
}
