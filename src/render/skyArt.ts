import { group, oval, path, sparkle, stone, svg, brass, metal } from './engraving'
import { icon } from './art'
import { boardInks, boardEtch } from './finishes'
import { sectionOf, starts, type Reward } from '../core/progression'
import { mutations, type Mutation } from '../core/calendar'

const tones = ['#85c8b8', '#eab275', '#a8dbe9', '#c59ad0', '#eb9283', '#a4adce', '#9cbf8b', '#e2c786']
const line = (d: string, stroke = brass, width = 1) => path(d, 'none', stroke, width)
const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
const at = (x: number, y: number, k: number, art: string) =>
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
export function skyChart(plate: number) {
  const shape = [
    'M48 75Q55 47 84 43 123 37 156 59q23 8 41-1l18-18-1 17 19 5-22 8q-18 24-48 28-23 1-38-5l-22 13 5-16Q67 94 48 75Z',
    'M76 88 89 65l38-12 16-19 6 10 11 5 17 3-9 10-16 1-14 20-5 22-7-2 3-23-20 6-7 21-7-1 3-23-12 4-11 15-6-2 12-20Z',
    'M48 79q33-6 67-2L80 40q30 3 57 25l-9-42q28 20 34 44 14-2 23-17 5-11 16-8l10 5-11 2q-8 18-19 27-19 20-57 15Z',
  ][plate]
  const detail = [
    'M49 74q31 7 62 0l31-13-18 24m-13-11 14 19m-70-14q22 14 45 13M71 83q12 6 26 7m35-37 24 6 17 14 29-11',
    'M144 42l-12-12-6-18m9 22-13-3-7-8m30 16 7-18-3-10m3 12 10-8M83 79l21-9 31 5 17-18',
    'M87 44l52 38-34-19m27-36 26 49-16-20m-72 25 54 4 26-6',
  ][plate]
  const hue = ['#87d9cf', '#c7d599', '#c5b4e8'][plate]
  const sparks = repeat(74, (i) =>
    i % 11
      ? oval((i * 139 + 7) % 320, (i * i * 3 + 17 * i + 3) % 132, 0.7, 0.7, '#e7d4b2')
      : sparkle((i * 57 + 9) % 320, (i * 43 + 9) % 132, 2.6),
  )
  const arc = line('M-12 86Q92-7 259 28T339 84 M-9 95Q103 0 252 34T339 89', '#b6a57870', 0.65)
  const waves = repeat(6, (i) =>
    line('M-8 ' + (107 + i * 4) + 'q34-12 66 0t60 0 54 0 66 0 55 0 55 0', '#8abcc277', 0.65),
  )
  return (
    '<svg class="sky-chart" aria-hidden="true" viewBox="0 0 320 132">' +
    '<rect width="320" height="132" fill="#172b3a"/>' +
    sparks +
    arc +
    oval(245, 41, 29, 29, 'none', '#bdab7c', 0.5) +
    oval(245, 41, 23, 23, 'none', '#bdab7c', 0.5) +
    path('M249 23q-17 13-4 27-17-4-15-16 3-9 19-11Z', '#f0d79a') +
    group(
      'translate(-6 -5) scale(1.08)',
      path(shape, plate === 0 ? '#498786' : '#416772', hue, 1.2) +
        (plate === 0
          ? path('M49 74q24 9 55 13 30 8 61 6-21 10-41 1l-21 12 4-16Q70 94 49 74Z', '#bcbd9d') +
            path('M64 58q23-21 58-10l19 9q-39-9-62 3Z', '#71aaa0') +
            path('M103 78q11 1 23-6l22-13q-13 21-37 34l-9 13 3-16Z', '#315f69', hue, 1) +
            line('M59 78q18 11 43 13m-36-12q13 7 37 10m-29-9q10 4 25 6', '#756756', 0.8) +
            line('M81 54q10-5 22-5m8 0 13 2m90 6-9 6 15 1', '#aed9be', 1)
          : path(shape, 'url(#hatching)')) +
        line(detail, hue, 1) +
        (plate === 0
          ? oval(68, 68, 2.5, 2.1, '#152c38', brass, 0.7) +
            oval(68.7, 67.5, 0.7, 0.7, '#fff9db') +
            sparkle(90, 52, 2.5) +
            sparkle(149, 61, 2.8) +
            sparkle(196, 62, 2.2) +
            line('M91 42q-2-11-12-15m12 15q5-18 14-19', hue, 1.1)
          : ''),
    ) +
    waves +
    line('M12 18V9h20m258 0h18v9M12 113v9h20m258 0h18v-9', brass, 0.7) +
    '</svg>'
  )
}

const vessels = [
  'M18 35Q12 64 29 74q18 10 38 0 16-10 11-39Z',
  'M20 36Q9 49 17 63l14 12h34l14-12q8-14-3-27Z',
  'M19 34q-3 19 5 30l24 17 24-17q8-12 5-30Z',
  'M26 31q4 9-8 19-9 15 9 22 21 9 42 0 18-7 9-22-11-10-8-19Z',
  'M17 35q8 29 18 35l13 11 13-11q10-7 18-35Z',
  'M20 34q-12 18-8 30 6 13 28 12l8 6 9-7q21 0 25-12 5-13-6-29Z',
]
export function potArt(i: number, size = 80) {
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

// Each material has a raw specimen in the cabinet and a polished finish on the board.
const samples = [
  () => at(45, 45, 2, stone(0, 0, 17, 0)) + line('M27 28l9-5m18 34 5-6', '#faffd8', 2),
  () =>
    path('M44 9q15 0 23 24l6 18q3 14-12 22-20 9-38-1-10-7-6-20l9-24q8-17 18-19Z', '#dd9954', brass, 2) +
    path('M23 52q0-18 19-35l-13 29 1 13Z', '#ffe1a2') +
    line('M31 69q18-10 23-36m-13 26-7-9m11 4 12-4m-8-4-4-8m6 2 8-4', '#784832', 2),
  () =>
    path('m13 51 4-16 15 11 8 21-9 7Z', '#579c9e', '#bbebe2') +
    path('m31 23 13-18 12 16-2 43-14 13-10-22Z', '#6bcac7', '#d9ffe8', 1.6) +
    path('m31 23 13-18-2 24-2 48-10-22Z', '#40929d') +
    path('m44 5 12 16-14 8Z', '#d1ffdf') +
    path('m52 44 19-17 6 15-13 25-20 9Z', '#4c9eaf', '#c6f7e5', 1.5) +
    line('m71 27-6 23-21 26m-2-47-11-6', '#ddffe5'),
  () =>
    repeat(6, (j) =>
      group(
        'rotate(' + j * 60 + ' 45 45)',
        path('m45 8 4 8-1 11 10-7-2 8-10 8-1 11-4-13-9-9 1-6 9 8-1-13Z', '#a6dbdf', '#e7fdff', 1.2),
      ),
    ) + stone(45, 45, 8, 1),
  () =>
    path('m11 52 9-28 21-13 23 7 15 26-8 23-26 11-24-7Z', '#77575e', '#e7ae87', 1.5) +
    path('m20 24 21-13-5 22-20 11Zm25 54 8-25 26-9-8 23Z', '#403f51') +
    line('m19 62 12-17 14 3 9-18 11-10m-20 28 7 10 18 9m-15-36-15-9', '#ff9a51', 3) +
    line('m31 45 14 3 9-18', '#ffe59b', 1.2),
  () =>
    path('M14 28h10v-9h11v-8h23v9h12v8h8v29h-9v9H58v10H33v-9H22v-9h-8Z', '#a8cac1', brass, 1.4) +
    path('M14 33h12v8h14v7h10v28H33v-9H22v-9h-8Z', '#4c8589') +
    path('M50 48h10v-9h10v-7h8v25h-9v9H58v10h-8Z', '#426279') +
    line('M23 27h12v-8h13m-19 29h8v9h8m12-22h9v-8', '#ddffe1', 3),
  () =>
    path('M10 55q1-22 25-38 23-17 33-1 8 11 10 30 1 19-20 26-32 14-48-2Z', '#986f85', brass, 1.5) +
    repeat(4, (j) =>
      group(
        'translate(' +
          45 * (1 - (1 - j * 0.16)) +
          ' ' +
          47 * (1 - (1 - j * 0.16)) +
          ') scale(' +
          (1 - j * 0.16) +
          ')',
        line(
          'M16 58q5-21 26-36 16-13 22 6t4 26q-7 15-27 16-22 2-25-12Z',
          ['#efc4b7', '#b2a2c6', '#fbd0a7', '#84b3bc'][j],
          3,
        ),
      ),
    ),
  () =>
    path(
      'M11 58q-4-14 7-15-2-13 9-12 2-14 13-9 10-13 19-2 13-3 13 12 13 2 7 17-2 11-28 24l-9 4Z',
      '#b493a4',
      brass,
      1.4,
    ) +
    line('m18 43 24 28m-15-40 17 34m-4-43 5 40m14-42-11 41m24-29L51 64', '#f5d7c1', 1.6) +
    oval(46, 55, 14, 13, '#dfd2c8', '#af958c', 1.8) +
    oval(42, 51, 5, 4, '#fffae8'),
  () =>
    path('M17 70Q5 41 32 26 54 13 72 12 70 48 57 59 38 74 17 70Z', '#589b81', '#c7e6b3', 2) +
    line('M13 78Q31 58 64 24m-40 39 1-15m8 6 19-4m-10-7 2-13m5 7 13-3', '#d9ecbd', 2),
  () =>
    path('M12 18q15-7 33 0t33 0l-11 48q-13 5-26-1T8 68Z', '#876085', brass, 1.3) +
    repeat(4, (j) =>
      group(
        'translate(' + -j * 2 + ' ' + j * 9 + ')',
        line('m18 24 6 5 7-4 7 7 7-3 8 5 7-5 8 1', '#f2cb8a', 1.8),
      ),
    ) +
    line('m12 68-3 7m10-8-3 9m11-10-2 8m12-7-3 9m11-8-3 10m11-9-3 10m12-11-2 9', brass, 1.8),
  () =>
    group(
      'rotate(15 45 45)',
      path('M35 19h20v15l13 17v17q-20 14-44-1V51l11-17Z', '#476b82', '#e4d6b2', 1.8) +
        path('m28 56 14 4 12-5 10 2v9q-18 9-36-1Z', '#d6ae69') +
        path('M33 14h24v8H33z', metal, brass) +
        line('M38 29v8l-10 16', '#c2e6e1', 2) +
        sparkle(44, 50, 7) +
        sparkle(53, 40, 3) +
        sparkle(54, 63, 4),
    ),
  () =>
    path(
      'M12 32q16-28 46-15 15 6 22-2-1 23-27 25-17 1-18 12 21-8 40 5-12 25-41 13-23-10-26 0-3-26 24-30 16-2 20-8-20 6-40 0Z',
      '#89a9ba',
      brass,
      1.4,
    ) +
    line('M17 29q16-14 37-7t22-1M14 56q6-10 25-12m-3 20q20 9 32-4', '#c6efcf', 2) +
    line('M22 32q9-8 23-6m-3 41q12 4 18 0', '#d4a9da', 2),
]
export function lookArt(id: number, size = 72) {
  const groupId = sectionOf(id),
    i = id - starts[groupId]
  if (groupId === 2) return potArt(i, size)
  if (groupId === 3) return frameArt(i, size)
  if (groupId === 1) {
    const [bg, fill, ink] = boardInks[i]
    const grid = repeat(25, (j) =>
      at(
        17 + (j % 5) * 12,
        18 + Math.floor(j / 5) * 12,
        1,
        path('M0 0h10v10H0z', fill, ink, 1) +
          group('scale(.1)', line(boardEtch[i], brass, 5)) +
          ([2, 6, 7, 10, 14, 18, 22].includes(j) ? stone(5, 5, 4.8, i % 6) : ''),
      ),
    )
    return svg(
      '0 0 92 94',
      path('m46 2 36 10 5 9v54l-9 9-32 7-32-7-9-9V21l6-9Z', bg, brass, 1.8) + grid + sparkle(46, 10, 3),
      size,
    )
  }
  return svg(
    '0 0 90 88',
    oval(45, 74, 32, 5, '#0f192a66') + samples[i]() + sparkle(20, 18, 3.5) + sparkle(74, 58, 2),
    size,
  )
}
export function giftArt(r: Reward, size: number) {
  if (r.kind === 'look') return lookArt(r.value, size)
  if (r.kind === 'title')
    return svg(
      '0 0 90 88',
      frameArt(2 + r.value, 88) + at(28, 27, 1, skyGlyph([7, 6, 5, 0][r.value], 34)),
      size,
    )
  if (r.kind === 'hint')
    return svg(
      '0 0 88 88',
      group(
        'rotate(-18 44 44)',
        path('M20 14h46v16q-8 3 0 8v32H20V39q8-5 0-10Z', '#496d70', brass, 1.8) +
          line('M25 19h36v45H25z') +
          at(28, 26, 1, icon('wand', 30)),
      ) + sparkle(70, 27, 4),
      size,
    )
  return svg(
    '0 0 88 88',
    path('m33 28-5-15 11 3 5-7 5 7 12-3-7 16q25 24 15 40-8 13-36 9-25-5-15-23Z', '#73624f', brass, 1.5) +
      path('m34 27 21 1-1 6-21-1Z', metal) +
      stone(43, 54, 14, 2) +
      stone(61, 67, 8, 1) +
      sparkle(25, 48, 4),
    size,
  )
}
