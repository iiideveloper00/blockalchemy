import { brass, dial, group, ink, oval, path, sparkle, stone, svg } from './engraving'
import { defaultFurnishing, slotFor } from '../core/workshop'

const edge = (d: string, fill: string) => path(d, fill, brass, 1.2)
const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${brass}"/>`
const moon = (x: number, y: number) => group(`translate(${x} ${y})`,
  path('M7-10q-17 1-13 13 5 9 15 3-14 0-2-16Z', '#f9e4a4'))
const frames = [
  'M9 54V28a23 23 0 0 1 46 0v26Z',
  'M7 18l12-12h26l12 12v29L45 59H19L7 47Z',
  'M5 32 17 12h30l12 20-12 22H17Z',
  'M6 25q26-33 52 0v22l-7 8H13l-7-8Z',
  'M32 4c34 0 33 55 0 55S-2 4 32 4Z',
  'M32 5l22 15v28L32 59 10 48V20Z',
]
const frame = (inside: string, shape: number, color = '#354152') => edge(frames[shape], '#735a4c') +
  group('translate(5 5) scale(.844)', edge(frames[shape], color)) + inside
const light = (shape: string, color: string) => path('M32 1v17', 'none', brass, 1.5) + edge(shape, color) +
  path('M32 20v26', 'none', ink, 1) + sparkle(32, 33, 7, '#fff2bb')
const books = (c: string[]) => c.map((color, i) => rect(6 + i * 11, 15 + (i % 3) * 5, 9, 39 - (i % 3) * 5, color) +
  path(`M${7 + i * 11} 43h7m-7 4h7`, 'none', brass, 0.8)).join('')
const ledge = path('M3 54h58v5H3Zm4 5v5m50-5v5', '#74594b', brass, 1.1)
const bottle = (x: number, y: number, fill: string) => group(`translate(${x} ${y})`,
  edge('M-4-13h8v6q10 6 8 16H-12q-2-10 8-16Z', '#283a45') +
  path('M-9 1q8-5 18 0l1 6h-20Z', fill) + path('M-6-13h12v3H-6Z', brass) +
  oval(-5, -1, 1.5, 3, '#eddeb6'))
const plant = (fill: string, bloom = '') => edge('M17 43h30l-5 17H22Z', '#a36553') +
  path('M32 45V14m0 14-10-9m10 17 12-10', 'none', brass, 1.4) +
  edge('M31 27Q8 28 12 12q17-2 19 15Zm2 11q2-20 20-18 1 16-20 18Z', fill) + bloom
const crystals = (a: number, b: number) => oval(32, 53, 28, 7, '#293841', brass, 1) +
  stone(22, 38, 11, a) + stone(37, 30, 16, b) + stone(49, 44, 7, a) + sparkle(49, 16, 4)
const carpet = (a: string, b: string) => edge('m8 24 47-5 6 24-54 5Z', a) +
  path('m12 28 40-5 5 16-46 4Zm9 6 11-7 13 5-11 7Z', b, brass, 1) +
  path('M8 48v5m6-6v5m7-6v5m32-9v5m7-6v5', 'none', brass, 1.2)
const sphere = (a: string, b: string) => oval(32, 54, 18, 5, '#755f53', brass, 1) +
  edge('M27 49h10l-1-9h-8Z', '#896456') + oval(32, 26, 16, 16, a, brass, 1) +
  oval(32, 26, 24, 8, 'none', b, 1.4) + sparkle(36, 21, 6)
const skies = [
  ['#29465c', '#688398', '#2d5969', 'M0 48Q17 31 33 37t31 1v26H0Z', 'M0 55q14-12 32-6t32-1v16H0Z'],
  ['#304357', '#7d8a9c', '#516876', 'M0 51l12-20 8 8 13-19 17 19 7-6 7 11v20H0Z', 'M0 56l16-10 10 5 13-10 25 8v15H0Z'],
  ['#543d58', '#a16366', '#4b435b', 'M0 48l12-5 10 7 16-10 26 3v21H0Z', 'M0 55q13-4 28 1t36-3v11H0Z'],
  ['#60495f', '#ac747f', '#655369', 'M0 44q14-15 34-5t30 4v21H0Z', 'M0 55q21-14 37-5t27-2v16H0Z'],
  ['#25384f', '#427b74', '#293c55', 'M0 50l13-18 11 7 12-10 16 15 12-9v29H0Z', 'M0 58l17-9 9 6 9-12 29 10v11H0Z'],
]
function sky(i: number) {
  const [base, high, low, back, front] = skies[i]
  const motif = [
    path('M3 53q13-7 25-4t30-4m-46 13q17-7 36-3', 'none', '#b1d5d1', 0.6),
    path('m12 31 8 8-7-3-5 2m25-18 9 10-9-3-6 3', '#e7dee6'),
    Array.from({ length: 6 }, (_, n) => oval(8 + n * 9, 51 - n % 2 * 3, 1, 2, '#ffcc8b')).join(''),
    path('M0 6q23 2 35 22M7 10l5 10m4-7 12 1', 'none', '#d493a1', 1) +
      Array.from({ length: 9 }, (_, n) => oval(n * 7, (n * 13) % 32 + 3, 1.5, 1, '#f2b1b9')).join(''),
    path('M0 15q12 7 32-1T64 9v9q-9-4-31 6T0 23Z', '#84c7a888'),
  ][i]
  return path('M0 0h64v64H0Z', base) + moon(17, 13) +
    Array.from({ length: 15 }, (_, n) => oval((n * 31 + 1) % 64, (n * 17 + 2) % 38, 0.45, 0.45, '#eee4bf')).join('') +
    path(back, high) + path(front, low) + motif
}

const art: (() => string)[] = [
  () => light('M10 36l12-15h20l12 15-12 15H22Z', '#b8a268') +
    path('M22 21l3 30m17-30-3 30M10 36h44m-30 15 8 8 8-8', 'none', brass, 1.1),
  () => frame(moon(29, 31) + sparkle(39, 24, 5) + sparkle(22, 42, 2), 0),
  () => frame(edge('m32 15 11 19-11 14-11-14Z', '#508998') + sparkle(32, 31, 6), 1),
  () => light('M14 30q0-15 18-15t18 15l-7 17H21Z', '#b45d54') + edge('M28 47h8v10h-8Z', '#ebaa65'),
  () => frame(edge('M32 18 45 28v10L32 49 19 38V28Z', '#90708e') + dial(32, 33, 11), 2),
  () => frame(path('M17 46l10-17 9 8 7-16 5 25Z', '#668982') + moon(23, 26), 3),
  () => frame(edge('M21 20h22v25H21Z', '#91a7b1') + path('M25 36l11-14m-4 19 8-10', 'none', '#e8e7d1', 1.5), 4),
  () => light('M32 14 48 27l-10 22H26L16 27Z', '#4b8e8a') + edge('M32 48v10', 'none'),
  () => light('M14 23q15-12 36 0l-4 20q-10 10-28 0Z', '#d58157') +
    path('M25 19l-3 24m17-24 3 24', 'none', '#f5c577', 1.5),
  () => frame(edge('M19 41q14-26 26 0Z', '#976370') + sparkle(32, 31, 8), 5),
  () => books(['#497d7d', '#81575d', '#86684d', '#525c7b', '#a07f50']) + ledge,
  () => sphere('#426978', '#e6bc72') + ledge,
  () => bottle(17, 43, '#83c2a6') + bottle(34, 35, '#d7a667') + bottle(49, 46, '#bd81a3') + ledge,
  () => crystals(0, 1) + ledge,
  () => group('translate(4 5) scale(.86)', plant('#668982', oval(32, 14, 9, 7, '#d98fae', brass, 1))) + ledge,
  ...skies.map((_, i) => () => sky(i)),
  () => plant('#53776c'),
  () => plant('#a7799c', sparkle(32, 14, 9, '#e7b7dc')),
  () => carpet('#83637e', '#b7809b'),
  () => sphere('#76576e', '#facd89') + sparkle(52, 15, 5),
  () => crystals(1, 2),
  () => crystals(3, 0),
  () => carpet('#447d78', '#77a696'),
  () => plant('#638e80', oval(32, 14, 8, 6, '#f2c36e', brass, 1)),
  () => edge('M9 32h46v24H9Z', '#785c56') + edge('M9 32q2-16 23-16t23 16Z', '#a77f60') +
    rect(28, 32, 8, 11, '#ddaf64'),
  () => crystals(2, 3) + sparkle(15, 17, 6) + sparkle(56, 23, 6),
]
const positions = [[2, 32, 62], [292, 29, 65], [289, 114, 67], [0, 0, 360], [0, 193, 74], [303, 208, 56]]
const windows = [
  'M9 54V25q0-12 23-19 23 7 23 19v29Z', 'M8 55V20L32 5l24 15v35Z',
  'M8 55V31q0-25 24-25t24 25v24Z', 'M6 53V28q0-18 26-14 26-4 26 14v25Z',
  'M32 5a26 26 0 1 1 0 52 26 26 0 1 1 0-52Z',
]
function windowArt(i: number) {
  const opening = windows[i]
  return `<defs><clipPath id="room-window-${i}"><path d="${opening}"/></clipPath></defs>` +
    `<g clip-path="url(#room-window-${i})">${sky(i)}${path('M32 5v54M8 34h48', 'none', '#dec8a688', 1.5)}</g>` +
    path(opening, 'none', brass, 2.3) + path('M12 56h40', 'none', brass, 1.6)
}

export function furnishingArt(id: number, slot = slotFor(id)) {
  const defaults = [
    () => light('M32 16 44 25l-4 22-8 6-8-6-4-22Z', '#e0aa66'),
    () => group('translate(6 2) scale(.8)', light('M32 16 44 25l-4 22-8 6-8-6-4-22Z', '#e0aa66')),
    () => books(['#416b68', '#85674d', '#755c61', '#416b68']) + ledge,
    () => windowArt(0),
    () => plant('#3e615e') + bottle(15, 49, '#8fb7a7'),
    () => plant('#53776c') + stone(14, 49, 5, 1),
  ]
  const drawing = id === defaultFurnishing ? defaults[slot]() : slot === 3 ? windowArt(id - 15) : art[id]()
  return svg('0 0 64 64', drawing, 64)
}

export function furnishedLayers(worn: number[]) {
  return worn.map((id, slot) => {
    if (id === defaultFurnishing) return undefined
    const [x, y, width] = positions[slot]
    const layer = `<svg x="${x}" y="${y}" width="${width}" height="${slot === 3 ? 242 : width}" viewBox="0 0 64 64" preserveAspectRatio="none">${art[id]()}</svg>`
    return slot === 2 ? group('translate(360 12) scale(-1 1)', layer) + layer : layer
  })
}
