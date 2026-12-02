import { potArt, frameArt } from './regalia'
import { labArt } from './cauldron'
import { figure } from './alchemists'
import { brass, dial, group, ink, metal, oval, path, sparkle, stone } from './engraving'
import { specimen } from './specimens'

const night = 'url(#night-window)'
const goldLine = '#ac936a'
const placeArt = (art: string, x: number, y: number, w: number, h: number) =>
  art
    .replace('<svg ', `<svg x="${x}" y="${y}" `)
    .replace(/width="[\d.]+"/, 'width="' + w + '"')
    .replace(/height="[\d.]+"/, 'height="' + h + '"')
const sky = (w: number, h: number) =>
  Array.from({ length: 46 }, (_, i) => {
    const x = (i * 47 + 37) % w,
      y = (i * 19 + 11) % h
    return i % 7 === 0 ? sparkle(x, y, 2.3) : oval(x, y, 0.65, 0.65, '#dbcea9')
  }).join('')
const scene = (view: string, art: string, cls = '') =>
  `<svg class="scene ${cls}" viewBox="${view}" aria-hidden="true">${art}</svg>`
function lantern(x: number, y: number, k: number) {
  return group(
    `translate(${x} ${y}) scale(${k})`,
    oval(0, 13, 30, 35, 'url(#lamp)') +
      path('M0-38v34M-8 0l8-6 8 6-2 19-6 5-6-5Z', '#4d4948', brass, 0.85) +
      path('M-5 3h10L3 16l-3 3-3-3Z', '#f1c57c', ink, 0.6) +
      path('M0 3v16M-7 1H7', 'none', brass, 0.8),
  )
}
const ridge = (d: string, fill: string) => path(d, fill, '#9db4a2', 0.45)
function skyline() {
  const peaks = path(
    'm46 97 39-31-9 17 9-7 10 6 15 3-25-19Zm64-12 33-30-11 20 9-6 15 9-13-23Zm112-4 32-29-8 17 7-4 13 12-12-25Zm69 10 32-20-10 12 8-3 9 6-7-15Z',
    '#99a69d66',
  )
  const towers = Array.from({ length: 7 }, (_, i) => {
    const x = 210 + i * 8,
      y = 99 - ((i * 7) % 17)
    return (
      path(`M${x} 108V${y}l3-9 3 9v18Z`, '#344858', '#83908a', 0.45) +
      oval(x + 3, y + 4, 0.8, 1.4, '#d2bd8b')
    )
  }).join('')
  return peaks + towers
}
function landscape(w: number, h: number) {
  return (
    `<svg width="${w}" height="${h}" viewBox="0 0 360 180" preserveAspectRatio="none"><rect width="360" height="180" fill="${night}"/>` +
    sky(360, 146) +
    path('M103 15q-16 18 7 22-18 6-23-9-3-12 16-13Z', '#efe4b7') +
    ridge(
      'M0 101 33 92 47 97 85 66 110 85 143 55 170 82 197 60 226 79 254 52 292 91 323 71 360 87v93H0Z',
      '#536675',
    ) +
    skyline() +
    ridge(
      'M0 120 30 98 54 113 83 91 125 117 168 87 198 110 238 83 277 106 306 95 335 111 360 97v83H0Z',
      '#384f59',
    ) +
    ridge('M0 137q42-30 83-12t77-5q32-10 65 2t68 2q37-14 67-8v64H0Z', '#2b444b') +
    path(
      'M0 136q48-10 93 0t75-9M145 48q48-9 83-4t60-3M10 67q33-8 59-4m108-31q18-5 36-3',
      'none',
      '#b4cbbe48',
      0.8,
    ) +
    path('M0 144q58-24 112-8t112-5 136 1v48H0Z', '#24383f') +
    '</svg>'
  )
}
function shelf(x: number, y: number, flip: boolean) {
  const books = Array.from({ length: 5 }, (_, i) =>
    group(
      'translate(' + i * 7 + ' ' + (i % 3) * 2 + ') rotate(' + (i === 4 ? 9 : 0) + ')',
      path('M0-33h6v32H0Z', ['#416b68', '#85674d', '#755c61'][i % 3], ink, 0.7) +
        path('M1-29h4m-4 21h4m-4 3h4', 'none', brass, 0.6),
    ),
  ).join('')
  return group(
    `translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`,
    books + path('M-6 1h53v4H-6Zm3 6h45l-6 4H2Z', '#775c49', goldLine, 0.8),
  )
}
function foliage(x: number, y: number, k: number) {
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const h = -i * 7 - 4,
      dx = i % 2 === 0 ? -12 : 12
    return path(
      `M${i * 1.2} ${h}q${dx} 0 ${dx * 1.6} -12q${dx * -1.4} 1 ${dx * -1.6} 12Z`,
      i % 2 ? '#52736a' : '#3e615e',
      goldLine,
      0.52,
    )
  }).join('')
  return group(`translate(${x} ${y}) scale(${k})`, path('M0 0Q7-22 9-60', 'none', goldLine, 1.2) + leaves)
}
export const workshopHeight = 384
export function workshop(hero: number, pot = 0, rim = 0, overlay?: string, furnishing: (string | undefined)[] = [], companion = '', foreground: string | true = '') {
  const frame =
    path('M0 0h360v276h-26V72Q306 31 258 16H99Q45 30 25 78v198H0Z', '#272b39', goldLine, 0.85) +
    path(
      'M13 274V79Q35 23 100 9h163q61 17 83 64v201M18 274V81Q44 26 101 13h160q58 18 79 62v199',
      'none',
      '#b89b69',
      0.85,
    ) +
    path(
      'M62 140V65q23-28 61-30v102m182 0V61q-27-24-60-27v107M62 91l61-12m121 0 61 10',
      'none',
      '#938b75',
      1,
    )
  const table =
    path('M0 238q150-9 360-1v41H0Z', '#394046', goldLine, 1.6) +
    path('M0 244q232-9 360-2v36H0Z', '#252b32') +
    path('M8 256q108-7 176-3m59-8 91 2m-279 16 98-2', 'none', '#806d56', 0.9)
  const cauldron = pot ? placeArt(potArt(pot), 135, 78, 174, 178) : labArt().replace('<svg class="lab-art"', '<svg x="39" y="19" width="357" height="250"')
  const art = scene(
    foreground ? '0 0 360 ' + workshopHeight : '0 0 360 278',
    (furnishing[3] ?? landscape(360, 242)) +
      frame +
      (furnishing[0] ?? lantern(32, 68, 1.1)) +
      (furnishing[1] ?? lantern(316, 46, 0.8)) +
      (furnishing[2] ?? shelf(0, 180, false) + shelf(358, 166, true)) +
      table +
      (furnishing[4] ? '' : foliage(19, 239, 0.8)) +
      (furnishing[5] ? '' : foliage(340, 227, 0.62)) +
      cauldron +
      placeArt(figure(hero, 128), 37, 90, 134, 162) +
      (rim ? placeArt(frameArt(rim), 34, 91, 140, 162) : '') +
      (furnishing[4] ?? placeArt(specimen('potion', 0, 32), 8, 221, 25, 31)) +
      (furnishing[5] ?? stone(310, 246, 6, 1) + stone(323, 244, 4, 2)) +
      (overlay ? '<image href="' + overlay + '" width="360" height="278"/>' : '') +
      (foreground === true ? path('M0 270h360v114H0Z', '#28323a') : foreground) + companion,
    'workshop-landscape',
  )
  return foreground === true ? art.replace('viewBox=', 'preserveAspectRatio="none" viewBox=') : art
}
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
export function outcome(state: 'clear' | 'won' | 'lost') {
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
      foliage(15, 226, 0.9) +
      foliage(338, 224, 0.7),
    'outcome-landscape',
  )
}
