export const plateDefs =
  '<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>' +
  '<linearGradient id="plate-enamel" x2="0.7" y2="1"><stop stop-color="#ffedc9" stop-opacity=".82"/><stop offset=".34" stop-color="#fff4ce" stop-opacity=".12"/><stop offset=".5" stop-color="#345361" stop-opacity=".06"/><stop offset="1" stop-color="#17202e" stop-opacity=".65"/></linearGradient>' +
  '<linearGradient id="plate-metal" x2=".8" y2="1"><stop stop-color="#effbea" stop-opacity=".78"/><stop offset=".43" stop-color="#f7dbab" stop-opacity=".05"/><stop offset=".52" stop-color="#222532" stop-opacity=".42"/><stop offset=".78" stop-color="#282a35" stop-opacity=".08"/><stop offset="1" stop-color="#0f1c29" stop-opacity=".42"/></linearGradient></defs></svg>'

import type { NodeKind } from '../core/model'
import { keeperFigure } from './keepers'
import { figure } from './alchemists'
import { instrument } from './specimens'
import { brass, glass, group, metal, oval, path, stone } from './engraving'

// Engraved illustrations use a dark silhouette, a colored body and a separate highlight plate.
type Plate = readonly [string, string, string, string]
const ink = '#15252d'
const landmarks: Record<NodeKind, Plate> = {
  small: [
    '#75c3ad',
    'M10 30h44l-4 16-10 8H24l-11-8zM8 28h48v5H8z',
    'M16 36l3 8 8 5h11l-14-3-4-10z',
    'M21 25q-7-5 2-13-1 6 3 8m7 4q-4-7 4-14m4 13q5-4 4-9',
  ],
  large: [
    '#84b7d4',
    'M7 27h50v6l-5 1-4 15-10 6H24l-12-8-2-13-3-1zM17 27l6-6h19l6 6z',
    'M17 36l4 10 9 4h10l-12-6-3-8z',
    'M12 33Q0 33 8 43l6 1m39-11q12 0 6 10l-6 2M26 18l3-9m6 8 4-11',
  ],
  elite: [
    '#e9a376',
    'M9 29l6-3 9 2 8-7 9 7 10-2 5 3-7 19-17 10-17-10zM17 23l-4-14 12 8 7-13 8 13 12-8-4 14z',
    'M23 34l9-4 9 4-9 12z',
    'M13 32l5 12 12 8m8-2 8-6m-14-5v-7',
  ],
  chest: [
    '#e9bf65',
    'M8 26l4-9 30-6 11 6 4 28-34 10-13-8z',
    'M10 28l33-8 12 5-34 10zM31 31l6-2 1 10-6 2z',
    'M11 32l11 6 33-9M22 38l2 15M18 16l4 9m13-13 5 9M14 41l5 3',
  ],
  camp: [
    '#e9a77a',
    'M3 43l17-26 17 26zM10 43l10-15 6 15zM23 52l29-8 5 3-31 9zM27 44l28 7-3 5-28-8z',
    'M31 43q-6-9 4-18l1 8q5-6 6-18 14 14 7 28l-7 4 1-10-5 7z',
    'M3 44h26m-12-26 6-2M47 22l3-5m-18 7-2-3',
  ],
  shop: [
    '#cca46a',
    'M7 28l8-14 31-3 12 15-1 6-4 2v17l-35 6-7-6V33z',
    'M13 26l6-11 8-1-4 12zM32 25l1-12 7-1 4 12zM16 41l35-6v9l-35 6z',
    'M9 29l8 4 36-6m-31 8v7m21-12v7M21 49v5m16-8v6',
  ],
  event: [
    '#ba9bdc',
    'M13 50l5-32 17-12 12 17-2 26-12 9z',
    'M21 31q11-15 23-3-10 17-23 3z',
    'M28 29l5-4 4 5-6 5zM21 48l11 4 7-5m-10-31 5-4m-15 8-2 13',
  ],
  boss: [
    '#d59591',
    'M5 51V30l-3-3 9-17 9 17-3 4v7l6-3V20L32 3l10 17v16l7 2v-8l-3-4 8-14 8 14-4 5v21l-26 8z',
    'M8 27l3-10 5 10zM26 20l6-11 6 11zM49 27l5-9 5 9zM26 54V43l7-7 6 7v11z',
    'M10 35v8m21-19v7m21 4v9M18 44l5-2',
  ],
}
const encounterPlates: Plate[] = [
  [
    '#bd96d1',
    'M8 53l5-23L27 8l13-4 13 29 4 21z',
    'M20 25l12-6 13 4-3 15-9 7-11-8z',
    'M22 28l8 2-5 4m16-7-7 4 5 2m-9 6 5-1',
  ],
  [
    '#78c9bd',
    'M4 43l14-10 9 1 10-15 12-2 9 20-12 13-27 4z',
    'M10 43l12-7 12 2 13-10 7 8-15 10-16 2z',
    'M31 34q6-7 1-13t4-13m3 15q9-5 5-14M18 41l7 2 8-1',
  ],
  [
    '#e4b984',
    'M5 25l14-9 15 7-2 19-14 8-12-7zM31 17l12-6 14 7 1 16-13 8-12-7z',
    'M7 26l13-6 11 5-12 7zM34 18l10-4 11 5-10 6z',
    'M19 32v16m26-23v15M11 33l1 2m2 3 1 2m10-8 1 2m19-15 1 1m5 9 1 1m-13-2 1 2',
  ],
  [
    '#d4b772',
    'M15 55l2-28 4-5v-8l12-12 13 13v9l4 4 1 27z',
    'M21 20l11-12 11 12zM24 42h17v12H24z',
    'M39 29a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-7-5v6l4 2',
  ],
  [
    '#94c5b7',
    'M3 37l8-3 45-3 5 5-14 13-29 5-12-7zM18 32V18l20-5 12 7v11z',
    'M14 21l9-9 17-3 11 10zM10 38l43-5-9 6-28 5z',
    'M26 23v7m10-9v9M7 56q10-5 20-3t27-4',
  ],
  [
    '#aa92df',
    'M4 42l24-25 32 12v10L36 25 9 51zM17 38l6-6 11 5-5 16-12-5z',
    'M23 35l9 4-5 9-7-3z',
    'M11 35l18-21 29 10M37 33q9 3 12 13M9 54q9-5 18 0t28-1',
  ],
  [
    '#8dc4d3',
    'M5 26l12-14 27-3 15 13-3 6-3 1v22l-41 4-3-22z',
    'M22 24l6-3 1-5 6-1 1 6 6 2-1 6-5 1-1 6-7 1-1-7-5 1z',
    'M14 38l8-1v12l-8 1zm28-4 7-1v12l-7 1z',
  ],
  [
    '#dc9a7a',
    'M5 48l24-6-1-12-11-10-2-10 11 9 5 4 4-18 2 17 12-12-5 15-8 7 2 9 18 7-22 7z',
    'M13 16l-2-8 7 2 4 9zm30 7 8-13 3 5-5 9z',
    'M12 49l19-4 7 6m-15-23 7 4m6-6 7-3',
  ],
  [
    '#c5b287',
    'M9 53l10-27 15-12 18 14-4 24z',
    'M19 31l19-8 10 8-18 9z',
    'M35 10l-4 31m-15-30 35 25m-32 3L48 9M30 23l5-4 4 5-4 4z',
  ],
  [
    '#d4ac79',
    'M7 45l34-8 14 6-33 10zM17 24l13-14 16 12-13 15zM32 29l5-5 20 17-5 6z',
    'M18 25l4-5 14 11-3 5zM27 14l4-4 15 12-4 5z',
    'M13 45l9 3 25-5',
  ],
  [
    '#8dbbc8',
    'M7 38l9-14 13-1 8-13 16 6 3 14-9 18-28 6-13-6z',
    'M29 27l9-13 10 3-6 13zM10 38l32-7 11 4-34 9z',
    'M19 44l1 7m10-12 1 6 6-2 1-6M4 21l2-2m48-13 2 3',
  ],
  [
    '#aeccbe',
    'M9 50l9-15Q18 12 53 5q-2 24-23 36l-11 1-8 13z',
    'M16 44L48 12 29 37z',
    'M26 27l3-9m1 7 10-5m-18 17 10-3',
  ],
  [
    '#d39a85',
    'M4 24l38-12 17 27-38 12z',
    'M7 25l24 6 10-17zM25 36l6-8 9 1 2 7-7 6z',
    'M7 15l11-3m-14 7 12-3m24 18 13 3M21 47l6-10',
  ],
  [
    '#aba7dc',
    'M5 26q-3-10 8-13 3-12 16-8 9-5 15 6 14-1 14 11l-8 6z',
    'M12 34l5-3-1 8-6 4zm15 6 7-5-2 11-6 3zm18-8 6-2-1 7-6 4z',
    'M12 24l12-1m-8 25-3 5m27-8-3 7',
  ],
  [
    '#a5d2cd',
    'M7 48l21-8 23 4 5 6-25 8zM18 26l17-13 14 12-4 16-20 4z',
    'M20 26l15-9 10 9-15 5z',
    'M30 31l-5 13m5-13 15-5M8 18l10 4 3-4-10-7zM45 9l3-6m4 11 6-3',
  ],
]
const faces: Plate[] = [
  [
    '#a9b4aa',
    'M7 52l-2-20 9-17 19-7 17 8 9 23-10 16-20 3z',
    'M12 29l13-11 10-5 15 8-11 7-14-1-9 12z',
    'M18 37l8-3 2 5-9 1zm18-2 9-5-1 7-7 2m-11 7 10-2',
  ],
  [
    '#a4b4d2',
    'M5 50q13-8 9-18-3-13 10-21Q38-1 49 13q8 8 2 21-4 7 7 13l-10 4-7-3-9 8-9-5-14 4z',
    'M21 29q10-14 26-7l-2 9-20 9z',
    'M24 29l7-3-3 6m9-7 6-1-4 6',
  ],
  [
    '#a7c9d3',
    'M7 49l6-32L32 4l20 13 6 32-17-7-9 14-8-14z',
    'M17 20l15-11v39l-9-13z',
    'M18 26l8 2 2 6-7-3m15 0 2-5 8-2-4 6',
  ],
  [
    '#cfaa8d',
    'M5 35l6-17 16-7 19 2 12 15-2 14-13 13-21-1-12-8z',
    'M9 33q22 12 45-3-4 23-23 21Q17 49 9 33z',
    'M17 24l7 1m13-3 8-2M16 37l6 9 4-6m9-1 4 7 5-10',
  ],
  [
    '#ababbb',
    'M2 46l4-14 7-4 4-15 14-6 17 8 5 14 7 7 1 14-16 2-12-4-17 5z',
    'M15 34l9-16 11-4 11 7 3 17-13-4-9 6z',
    'M20 27l9-2 2 5-9 2m14-7 7 1 2 5-8-1',
  ],
  [
    '#d3ad76',
    'M5 40l8-8-2-19 10 4 9-13 6 11 17-6-4 21 10 11-14 8-15 8-17-10z',
    'M16 22l12 4 4 20-11-11zm20 3 12-6-5 18-10 8z',
    'M20 29l7 3m11-2 6-3m-18 16 7 4 7-6',
  ],
  [
    '#aaa78f',
    'M7 53V29l9-9V8l9 7 7-12 7 12 10-6v12l9 10v21z',
    'M15 32l8-7h19l8 7-6 17H21z',
    'M22 34h7v5h-7zm15 0h7v5h-7zm-11 9h15',
  ],
  [
    '#bfab89',
    'M4 36Q3 18 16 17l3-9 9 5 14-3 4 8q13 1 14 14l-6 16-22 9-20-8z',
    'M11 36q22 11 42-3l-5 12-17 7-12-7z',
    'M15 28l8-2 4 4m11-2 4-4 7 1M20 39l5 6 3-5m11 0 4 3 2-6',
  ],
  [
    '#d0a088',
    'M6 49q10-8 8-18l-3-11 8 3 2-17 9 12 8-15 5 18 10-7-3 16 9 13-10 8-18 5z',
    'M20 37l4-12 7 9 8-14 4 17-13 13z',
    'M20 39l8 2m7-4 9-4',
  ],
  [
    '#9dcfd8',
    'M7 49l5-19-5-14 14 3 9-17 8 16 17-7-5 19 8 16-26 12z',
    'M13 24l13 4 5 21-10-9zm24 2 12-7-8 24-8 7z',
    'M19 32l6 3m12-4 6-4m-16 18 6 4',
  ],
  [
    '#baaa92',
    'M5 50l8-14-3-16 9-13 14-4 16 10 6 18-10 6 13 12-24 9z',
    'M17 20l14-7 15 6-2 14-10 10-13-7z',
    'M20 25l9 3-4 5m12-6 7-5-2 8m-14 7 7-2',
  ],
  [
    '#a4b98d',
    'M5 51l11-14-5-8 4-9-6-11 13 9 8-14 5 14 16-12-5 17 8 8-12 7 12 12-20 8z',
    'M20 26l13-7 13 6-7 14-10 4-10-8z',
    'M22 28l8 1-2 6m6-7 6-3-2 7m-7 5 4 1',
  ],
  [
    '#daa68b',
    'M4 45l9-12-8-17 14 5L16 3l14 11 6-13 5 14 16-7-5 17 8 11-9 13-17 11-18-8z',
    'M14 27l14 1 6-8 7 7 10-6-5 19-13 12-14-10z',
    'M18 33l10 3 2 6-9-4m15-5 10-5-2 7-8 5m-9 6 6 3 7-6',
  ],
  [
    '#86b8c9',
    'M2 41l9-13-7-13 12 3 5-12 9 10q19-8 27 7l5 12-10 12-22 9-16-9-12 5z',
    'M12 37q24 7 45-8-2 14-26 22z',
    'M35 24l8-3 4 4-7 4m-21 9 3 7m4-7 3 8m4-10 3 8m4-11 3 8',
  ],
]
function frame(size: number, content: string) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    content +
    '</svg>'
  )
}
function plateDrawing(p: Plate) {
  const [tone, body, light, etch] = p
  return (
    oval(32, 55, 24, 3.2, '#10202b77') +
    group('translate(0 1.3)', path(body, ink, ink, 1.6)) +
    path(body, tone, ink, 1.15) +
    path(body, 'url(#plate-enamel)') +
    path(body, 'url(#hatching)').replace('<path', '<path opacity=".26"') +
    path(light, '#e5d6ae', ink, 0.85) +
    path(light, 'url(#plate-metal)') +
    group('translate(.15 .8)', path(etch, 'none', '#ffe8ac99', 1)) +
    path(etch, 'none', ink, 1.33)
  )
}
export const landmarkArt = (kind: NodeKind, size: number) => frame(size, plateDrawing(landmarks[kind]))
// Distinct regalia extends each silhouette beyond the mask.
const regalia = [
  'M3 52 8 37 4 30 12 15 16 22 11 38 16 53Z M48 51l5-20 7 11-2 10Z',
  'M4 53Q0 47 10 40q8-6 4-16 10 13-1 22 6-1 9-6-2 12-18 13Z M45 45q15-2 11-19 12 18-7 25Z',
  'M3 44 7 18l14-13-6 17Z M48 18l7-7 7 35-11-9Z',
  'm6 29-4-13 13 8Z M47 22l13-11-2 20Z',
  'M2 52V36l12-8 7 12-6 13Z M45 42l6-12 11 9v12l-15 2Z',
  'm3 34 8-6-5-13 13 4L14 5l14 13-9 15Z M48 23l12-12-4 15 7 6-12 5Z',
  'M3 54V24l8-5V8l6 4v13l-6 7v21Z M48 54V31l-5-7 6-12 8-4v16l5 7v21Z',
  'M15 35q4 9 10 9l-2-7 8 3-1 8-9 1Z M39 39l10-6q-1 8-9 12Z',
  'M2 49q9-7 6-21 9 5 8 17Z M44 19q9-4 9-15 7 12-4 23Z',
  'm5 31 3-17 9 10-1 9Z M18 16l4-14 7 13Z M45 21 60 9l-5 19Z',
  'M8 19 17 6l12-3-4 9-9 9Z M45 25l8-5 6 16-8 6Z',
  'm2 35 12-6-9-12 10 4-2-16 8 15-2 12-7 5Z M43 27l9-10 3-11 3 13-6 6 9-1-9 8Z',
  'm4 18 13 5-4-18 14 10L32 0l8 15 16-10-5 16 11-3-11 12-18-8-19 9Z',
  'M7 32Q1 19 1 12l10 5 4 9 3-11 8-8-1 17Z M31 45q-7 17-16 18l6-14Z',
]
const keeperInlay = [
  'M20 36l6-2-2 3Z',
  'M25 28l5-2-3 6Zm12-2 6-2-5 5Z',
  'm17 24 10 4-1 3Z',
  'm19 25 5 1-2 3Z',
  'm21 27 7-1 1 3-7 1Z',
  'm21 28 6 4-2 2Z',
  'm23 34 5 1v3h-5Z',
  'm16 28 6-2 3 3Z',
  'm19 38 9 2-1 3Z',
  'm19 32 6 2-1 3Z',
  'm20 25 9 2-5 5Z',
  'm22 27 7 1-2 5Z',
  'm18 33 10 3 1 5Z M36 33l10-5-2 6-8 4Z',
  'm35 24 8-2 4 3-6 3Z',
]
export function keeperArt(id: number, size: number) {
  const face = plateDrawing(faces[id])
  const tone = faces[id][0]
  const detail =
    path(regalia[id], tone, ink, 1.35) +
    path(regalia[id], 'url(#plate-metal)', brass, 0.55) +
    path(keeperInlay[id], id === 12 ? '#ffe39c' : '#c0f5e9', ink, 0.4)
  const ornament =
    id === 1
      ? group('translate(32 17)', path('m0-6 3 5-3 6-3-5Z', glass, brass, 0.7))
      : id === 12
        ? stone(32, 14, 4, 4)
        : id === 13
          ? oval(43, 25, 1.6, 1.6, metal)
          : ''
  const mist =
    id === 1
      ? path(
          'M10 48q12-7 10-20-2-12 11-16 9-4 15 3-13-1-16 8l-7 9q-1 12-13 16Zm17-8q6 4 16-5-2 14 5 15l-7-1-7 6-8-4-7 1q9-5 8-12Z',
          '#9aa8c5',
          ink,
          0.72,
        ) +
        path('M12 46q9-5 10-16m4-7q3-9 13-10m-6 32-2 5m8-9 1 6', 'none', '#e5d6c4', 0.85) +
        path('M7 51q-6 4-4 6 10 4 19-1 13-6 23 0 7 5 15-2-1 7-11 6-9-6-21-1-13 5-25 0-5-3 4-8Z', '#a8c1ca99')
      : ''
  // The face and body share one SVG viewport so a drop shadow is rasterized only once.
  return keeperFigure(id, face + detail + mist + ornament, size)
}
export const eventArt = (id: number, size: number) => frame(size, plateDrawing(encounterPlates[id]))
export const heroArt = figure

// A wide engraved landscape forms the horizon behind each encounter's illustrated subject.
function foreground(scene: string, tone: string) {
  if (scene === 'vault')
    return (
      '<g stroke="' +
      tone +
      '" stroke-opacity=".45" fill="#233539"><path d="M0 0h47L31 21l-5 24-9-16L6 51 0 46zM291 0h69v47l-10-15-6 7-7-30-8 13-9-13-20 6z"/><path d="M0 160v-34l8-31 8 19 12-36 9 33 9-10-5 37 16 22zm360 0h-65l13-14 2-33 9 10 9-43 10 30 10-14 3 32 9 7z"/><path d="m8 95 3 32 5-13m12-36-3 53 12-20m291-31-3 55 13-25" fill="none"/></g>'
    )
  if (scene === 'grove')
    return (
      '<g fill="#162e31" stroke="' +
      tone +
      '" stroke-width=".6" stroke-opacity=".39">' +
      [
        [14, 124, 1],
        [36, 119, 0.65],
        [53, 124, 0.4],
        [302, 124, 0.55],
        [329, 118, 0.8],
        [350, 120, 1.2],
      ]
        .map(
          ([x, y, k]) =>
            '<path transform="translate(' +
            x +
            ' ' +
            y +
            ') scale(' +
            k +
            ')" d="M0-50-9-28h4l-9 15h5l-10 16h16v10h5V3h17L9-13h5L5-28h4z"/>',
        )
        .join('') +
      '</g>'
    )
  if (scene === 'atelier')
    return (
      '<g fill="#273943" stroke="' +
      tone +
      '" stroke-opacity=".4" stroke-width="1"><path d="M0 16h64v4H0zm0 84h73v5H0zm294-73h66v4h-66zm-2 76h68v5h-68z"/><path d="M10 74h9v9l7 9-2 8H5l-1-8 8-9zM34 66h11l-2 7v21l3 5H32l3-5V73zM308 78h9v9l8 10-3 6h-20l-2-7 9-9zM339 82h9v21h-9z"/></g>'
    )
  return (
    '<g fill="none" stroke="' +
    tone +
    '" stroke-opacity=".48" stroke-width=".7"><path d="m10 43 17-11 19 10 12-21m239 23 21-20 25 5"/><circle cx="27" cy="32" r="2"/><circle cx="318" cy="24" r="2"/></g>'
  )
}

export function vista(subject: string, tone: string, scene = 'stars') {
  const stars = Array.from(
    { length: 29 },
    (_, i) =>
      '<circle cx="' +
      ((17 + i * 71) % 360) +
      '" cy="' +
      (6 + ((i * 17) % 98)) +
      '" r="' +
      (i % 4 === 0 ? 1.1 : 0.6) +
      '" fill="#e9dcbc"/>',
  ).join('')
  const ridges = [
    'M0 96 22 87 38 91 65 60 88 81 119 52 145 76 176 61 209 75 240 48 275 81 304 61 339 83 360 70V160H0z',
    'M0 119 35 88 61 108 87 93 126 119 158 97 196 107 237 92 275 111 305 86 339 99 360 91V160H0z',
    'M0 135q55-24 95-7t78 1 85 0 102-13v44H0z',
  ]
  const strokes = Array.from({ length: 25 }, (_, i) => {
    const x = (i * 47) % 340,
      y = 134 + ((i * 7) % 21)
    return '<path d="M' + x + ' ' + y + 'q5-1 13-1" />'
  }).join('')
  return (
    '<div class="vista" style="--tint:' +
    tone +
    '"><svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="360" height="160" fill="#202d3d"/>' +
    stars +
    '<circle cx="180" cy="63" r="51" fill="' +
    tone +
    '" fill-opacity=".1" stroke="' +
    tone +
    '" stroke-opacity=".38"/><circle cx="180" cy="63" r="56" fill="none" stroke="' +
    tone +
    '" stroke-dasharray="1 5" opacity=".38"/>' +
    ridges
      .map(
        (d, i) =>
          '<path d="' +
          d +
          '" fill="' +
          ['#364751', '#293d46', '#21343c'][i] +
          '" stroke="' +
          tone +
          '" stroke-opacity=".34" stroke-width=".8"/>',
      )
      .join('') +
    '<g fill="none" stroke="' +
    tone +
    '" opacity=".26">' +
    strokes +
    '</g>' +
    foreground(scene, tone) +
    '</svg><div class="vista-subject">' +
    subject +
    '</div></div>'
  )
}

export const relicArt = instrument
