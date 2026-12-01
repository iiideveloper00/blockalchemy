import { asset, scheduleForLook } from '../ui/eventCatalog'
import { group, oval, path, sparkle, stone, svg, brass, metal } from './engraving'
import { icon } from './icons'
import { mutations, type Mutation } from '../core/calendar'

export const tones = ['#85c8b8', '#eab275', '#a8dbe9', '#c59ad0', '#eb9283', '#a4adce', '#9cbf8b', '#e2c786']
export const line = (d: string, stroke = brass, width = 1) => path(d, 'none', stroke, width)
export const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
export const at = (x: number, y: number, k: number, art: string) =>
  group('translate(' + x + ' ' + y + ') scale(' + k + ')', art)
const sigils = ['prism', 'coin', 'frost', 'leaf', 'fire', 'citadel', 'moon', 'star']
export const skyGlyph = (i: number, size = 24) => icon(sigils[i], size)

export function eventMedal(m: Mutation, size = 64) {
  const i = mutations.indexOf(m),
    hue = tones[i]
  const spokes = repeat(8, (j) =>
    group('rotate(' + j * 45 + ' 48 44)', path('m48 4 3 9-3 4-3-4Z', hue, brass, 0.7)),
  )
  return svg(
    '0 0 96 96',
    path('m27 57-8 32 14-6 8 8 7-34m1 0 7 34 9-8 12 6-8-32', '#755f70', brass, 1.3) +
      oval(48, 44, 36, 36, '#213544', brass, 1.1) +
      spokes +
      oval(48, 44, 28, 28, '#243442', hue, 2.6) +
      oval(48, 44, 24, 24, 'none', brass, 0.8) +
      '<g color="' +
      hue +
      '">' +
      at(30, 26, 1, skyGlyph(i, 36)) +
      '</g>' +
      stone(48, 78, 5, i % 6),
    size,
  )
}

// Three engraved sky charts. Their linework traces a whale, a stag, and a flying swan.
const vessels = [
  'M18 35Q12 64 29 74q18 10 38 0 16-10 11-39Z',
  'M20 36Q9 49 17 63l14 12h34l14-12q8-14-3-27Z',
  'M19 34q-3 19 5 30l24 17 24-17q8-12 5-30Z',
  'M26 31q4 9-8 19-9 15 9 22 21 9 42 0 18-7 9-22-11-10-8-19Z',
  'M17 35q8 29 18 35l13 11 13-11q10-7 18-35Z',
  'M20 34q-12 18-8 30 6 13 28 12l8 6 9-7q21 0 25-12 5-13-6-29Z',
]
export function potArt(i: number, size = 80) {
  const event = i >= 100 && scheduleForLook(i)
  if (event) return svg('0 0 96 96', '<image href="' + asset(event,i) + '" width="96" height="96"/>', size)
  const hue = tones[[0, 1, 2, 6, 3, 4][i]]
  const handle = line('M23 40Q3 31 8 49q2 7 11 7m56-16q20-9 15 9-2 7-11 7', brass, 3)
  const steam = line('M34 28q-7-8 1-13m13 11q7-7 2-12t3-10m8 20q-4-6 3-13', hue, 1.4)
  const feet = path('m25 67-5 13q3 5 11-3l4-6m29-5 10 13q-2 6-9 0l-7-8', metal, brass, 1)
  const decoration = [
    line('M21 57q26 23 54-1') + stone(48, 60, 7),
    line('m21 47 10 17 17 8 18-8 9-17M31 64l5-19m29 19-5-19') + stone(48, 57, 8, 2),
    line('M22 45l26 30 26-30M33 44l15 31 14-31', hue, 1.4) + sparkle(48, 54, 8),
    line('M20 64q6-18 23-17-9 9-19 11m29 12q-3-16 17-19-2 10-15 14', hue, 2) + stone(47, 57, 5),
    oval(48, 54, 18, 9, 'none', brass, 1) +
      group('rotate(-38 48 54)', oval(48, 54, 20, 8, 'none', hue, 1.5)) +
      stone(48, 54, 7, 3),
    path('m20 53 10 8-3-13 15 13 7-20 7 20 12-12-1 12 10-10-8 19-20 7-20-7Z', '#973f50', brass) +
      stone(49, 60, 7, 4),
  ][i]
  return svg(
    '0 0 96 90',
    steam +
      feet +
      handle +
      path(vessels[i], ['#365653', '#866345', '#426776', '#54694c', '#514664', '#744655'][i], brass, 1.6) +
      path(vessels[i], 'url(#hatching)') +
      decoration +
      oval(48, 35, 32, 8, metal, '#433c36', 1.1) +
      oval(48, 34, 28, 5.4, '#233d48', brass, 1) +
      oval(48, 35, 22, 2.8, hue) +
      sparkle(36, 29, 3.7) +
      sparkle(62, 16, 2.2, hue),
    size,
  )
}

export function frameArt(i: number, size = 72) {
  const event = i >= 100 && scheduleForLook(i)
  if (event) return svg('0 0 96 96', '<image href="' + asset(event,i) + '" width="96" height="96"/>', size)
  if (!tones[i]) i = 0
  const hue = tones[i]
  const rim = [
    'M48 6 76 18 89 46 76 75 48 89 19 75 7 46 19 18Z',
    'M10 79V37Q10 15 48 5q38 10 38 32v42l-38 10Z',
    'M48 4 62 14 81 12 83 31 92 47 82 63 82 80 62 81 48 92 33 82 14 81 13 63 4 47 14 30 15 13 32 14Z',
    'M48 5 88 34 80 72 48 90 16 72 8 34Z',
    'M12 72V31L29 10l19 6 19-6 17 21v41L48 89Z',
    'M48 3 59 15 77 11 82 32 92 47 80 59 76 80 57 83 48 93 34 82 14 78 14 60 5 47 15 31 18 13 36 15Z',
    'M48 5Q83 6 88 47 84 83 48 90 12 82 8 47 13 10 48 5Z',
    'M8 75V27l17 7-3-23 19 14 7-22 9 22 18-14-3 23 16-7v48L48 91Z',
  ][i]
  const ornaments = repeat(6 + (i % 3), (n) =>
    group('rotate(' + (n * 360) / (6 + (i % 3)) + ' 48 48)', path('m48 9 3 8-3 4-3-4Z', hue, brass, 0.65)),
  )
  return svg(
    '0 0 96 96',
    path(rim, 'none', brass, 4) +
      path(rim, 'none', hue, 2) +
      oval(48, 48, 30, 30, 'none', hue, 1) +
      ornaments +
      stone(48, 83, 5, i % 6),
    size,
  )
}
