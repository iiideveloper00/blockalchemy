import { potArt, frameArt } from './regalia'
import { labArt } from './cauldron'
import { figure } from './alchemists'
import { brass, group, ink, metal, oval, path, sparkle, stone } from './engraving'
import { drawSpecimen, rotationVial } from './specimenPlate'

const night = 'url(#night-window)'
export const goldLine = '#ac936a'
export const placeArt = (art: string, x: number, y: number, w: number, h: number) =>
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
export const scene = (view: string, art: string, cls = '') =>
  `<svg class="scene ${cls}" viewBox="${view}" aria-hidden="true">${art}</svg>`
export function lantern(x: number, y: number, k: number) {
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
export function landscape(w: number, h: number) {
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
export function foliage(x: number, y: number, k: number) {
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
      (furnishing[4] ?? placeArt(drawSpecimen(rotationVial, 32), 8, 221, 25, 31)) +
      (furnishing[5] ?? stone(310, 246, 6, 1) + stone(323, 244, 4, 2)) +
      (overlay ? '<image href="' + overlay + '" width="360" height="278"/>' : '') +
      (foreground === true ? path('M0 270h360v114H0Z', '#28323a') : foreground) + companion,
    'workshop-landscape',
  )
  return foreground === true ? art.replace('viewBox=', 'preserveAspectRatio="none" viewBox=') : art
}
