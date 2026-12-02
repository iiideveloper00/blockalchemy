import { brass, glass, group, ink, metal, oval, path, stone, svg } from './engraving'

// The eight figures have different profiles, headgear, clothing cuts and hand-held instruments.
const costumes = [
  [
    '#448f87',
    '#254e56',
    '#bce0cb',
    '#c58361',
    'M43 66 29 75 21 97 8 113 29 116 24 127 80 126 75 108 94 113 73 77 58 67Z',
  ],
  [
    '#a55f47',
    '#583b3a',
    '#e7b881',
    '#ae7157',
    'M37 66Q16 62 12 85L6 112l14 7 11-16-3 23h54l-9-21 10 5 12-8-16-30-20-8Z',
  ],
  [
    '#938057',
    '#49424a',
    '#d2be97',
    '#91634d',
    'M34 64Q20 69 17 83L9 107l15 8-5 12h73l-9-18 12-4-14-30-25-10Z',
  ],
  [
    '#82739e',
    '#443956',
    '#d9bdd9',
    '#d3a58c',
    'M39 63 26 78 31 89 7 125l25-6-6 9h61L69 91l16 12-7-25-16-16Z',
  ],
  [
    '#658aa0',
    '#36445b',
    '#d7cba9',
    '#9b7059',
    'M34 63 24 74 8 97 18 110 32 99 18 126l24-6 6 7 14-4 17 4-9-28 20 10-9-32-21-13Z',
  ],
  [
    '#839278',
    '#40524d',
    '#dfcfab',
    '#bd896c',
    'M39 64 32 72 19 96l-13 9 9 7 18-9-5 23h43l-5-21 21 1 3-8-22-28-11-6Z',
  ],
  [
    '#ae795c',
    '#624448',
    '#e1ba8c',
    '#a9765a',
    'M36 63 22 71 10 88l5 13 14 4-6 23h55l-7-22 19-4-4-23-26-15Z',
  ],
  [
    '#618998',
    '#3e5067',
    '#c0cbdf',
    '#9b6d5c',
    'M38 63 20 71 11 99l12 5 7-13-9 36 29-6 24 6-3-25 23 4-7-24-25-17Z',
  ],
] as const
const headgear = [
  'M10 45Q21 40 29 33l9-24Q50 14 64 4l-1 10-10 7 15 16 22 8-21 5-35-2-23 3Z',
  'M28 42 30 23l9-11 18-3 13 7 6 22-15-5-26 9Z',
  'M16 36Q21 20 34 23l4-14 23-4 9 19 10 1 4 12-18 5-34-2Z',
  'M1 49 27 30 39 7l13 6L74 2 61 20l6 11 28 3-18 11-54 10Z',
  'M16 35 31 15l19 2 9-8 19 7-3 22-13-8-23 11Z',
  'M28 42Q16 13 36 13q5-13 15-10l7 9q16 0 16 26l-10-9-20 5Z',
  'M20 38 23 20l10 1 4-14 18 6 13-6 6 14 9 11-17 9-25-4Z',
  'M19 38 25 20l10 3L48 4l8 12 12-7 5 14 10 9-23 8-23-4Z',
]
const hair = [
  'M28 40q-6 12 3 23l2-14 4 6 5-11 5 5 8-11 11 6 1 9q9-1 6-14l-27-7Z',
  'M28 37h43l-1 14-9-11-12 3-9-2-5 15-7-3Z',
  'M28 35q-9 21 3 27l4-20 13 2 18-10 3 18 6-8-3-12Z',
  'M28 37q-14 25-8 41l9-9-1 20 10-15 3-21 10-14 12-3 3 16-2 17 12 14-2-21 7 5q-5-24-9-34Z',
  'M27 33 16 47l10 1-6 10 11-2-4 12 12-7 2-18 14-6 11 4 1 11 10-1-4-8 9 1-11-13Z',
  'M28 37q8-22 26-14l13 9-19-1-14 10-4 17-5-8Z',
  'M27 37 22 54l8 13 1-14 5 4 3-13 16-9 12 6-2 17 8-5 1-22Z',
  'M24 36q-6 25 3 42l6-8-2-18 11-10 18-5 6 8 3 25 7 12 3-11-4-32Z',
]
const tools = [
  () =>
    path('M60 89 82 83 89 103 67 111 51 101Z', '#5f423e', brass) +
    path('m63 92 17-6 6 14-17 7z', '#3c6e69', brass) +
    stone(75, 96, 4),
  () =>
    group(
      'rotate(-26 75 77)',
      path('M72 66h6v46h-6z', '#9f6d47', ink, 2) +
        path('M61 57l6-5h20l6 5v12l-5 4H62z', metal, ink, 2) +
        path('M64 58h22v8H64z', '#677a76', brass),
    ),
  () =>
    path('m59 87 7-7 9 2 7-3-1 8q15 18-1 24-24 6-21-10z', '#ad8252', ink, 2) +
    path('m61 90 19-3m-15 4 1 13m9-15 4 10', 'none', brass) +
    stone(70, 99, 5, 2),
  () =>
    path('m78 118 4-44 4 1-5 43z', metal, ink) +
    oval(83, 62, 12, 18, metal, ink, 1.7) +
    oval(83, 62, 9, 14, '#819dae', brass) +
    path('m76 65 12-13m-12 18 14-14', 'none', '#e2f5ee', 1.6),
  () =>
    path('M49 85q12-1 18 5l18-10 6 20-20 11-18-7Z', '#776250', brass, 2) +
    path('M50 81q11-2 17 5l17-10 4 20-19 10-17-8Z', '#ecd4a3', ink) +
    path('m67 87 2 16m3-12 11-7m-10 11 11-7m-28-2 7 3', 'none', '#75645b', 1.4),
  () =>
    path('M72 114 85 44l2 1-12 70Z', metal, ink) +
    path('M85 53q-24-10-17-22 15 3 17 22m1-6q0-18 14-21 1 15-14 21Z', glass, ink),
  () =>
    path('m56 102 22-26 8 6-24 24-8 3z', metal, ink, 1.8) +
    path('m77 76 9-10 10 5-10 12z', '#60908c', brass) +
    path('m63 99 14-15', 'none', ink),
  () =>
    path('m51 96 26-19 15 5-21 25-17-2z', '#947158', brass, 1.8) +
    path('m60 98 19-15 5 1-16 15z', ink, brass) +
    path('M66 97q19 15 30-4m-30 6q16 15 29 4', 'none', '#bba2d7', 1.8),
]
const silhouettes = [
  // Satchel strap, smith's striking hammer, weighing scales, crescent staff, folios, reed, chisels and loom.
  () =>
    path('m65 72 11 2 10 36-8 9-13-5Z', '#845f48', brass) +
    path('m68 77 8 26m-7-16 9-2', 'none', '#e9c896', 1.2),
  () =>
    group(
      'rotate(-35 28 72)',
      path('M23 33h6v91h-6Z', '#8b624b', ink, 1.8) +
        path('M8 18l8-6h28l6 6-1 18-7 5H9Z', '#68818b', ink, 2) +
        path('m12 20 6-5h22l5 4-8 4H12Z', '#d2d5bd', brass) +
        path('m18 28 17-2-2 8-13 1Z', metal, ink),
    ),
  () =>
    group(
      'translate(5 53)',
      path('m7 43 1-37 3-2 1 39Z', metal, ink) +
        path('M0 15 25 9m-21 6-4 13h11L4 15m17-5-5 15h12l-7-15', 'none', brass, 1.4) +
        path('M0 28h12q-5 9-12 0Zm15-3h14q-8 9-14 0Z', metal, ink),
    ),
  () =>
    path('M18 45Q4 60 17 80q8 12-7 25 20-4 18-19 5 8-1 15 18-8 6-25-12-13-3-30Z', '#40354d', brass, 0.85) +
    path('m14 115-1-61 3-1 2 62Z', metal, ink) +
    path('M18 27Q0 35 12 47l6 4Q-3 51 2 36q3-9 16-9Z', metal, brass),
  () =>
    group(
      'rotate(-12 14 78)',
      path('m2 59 18-6 8 3v28l-18 8-8-3Z', '#987555', ink, 1.3) +
        path('m2 59 8 4 17-7m-17 7v25', 'none', brass) +
        path('m14 64 9-4v14l-9 4Z', glass, ink),
    ) +
    path('m73 55 13-6 9 4-1 20-13 5-8-4Z', '#876583', brass) +
    path('m76 56 6 2 11-5m-10 5-1 16', 'none', brass, 0.75),
  () =>
    path('m17 122 6-73 2-1-4 74Z', metal, ink) +
    path('M24 63q-12-6-12-19 13 9 12 19m1-20q3-13 11-14-2 11-11 14Z', glass, brass, 0.7),
  () =>
    group(
      'rotate(15 73 65)',
      path('M68 44h4v55h-4Zm8-11h5v60h-5Zm8 14h4v43h-4Z', metal, ink, 1.4) +
        path('m68 44 1-8 3 8m4-11 2-10 3 10m3 14 1-8 3 8Z', '#bdc9c4', ink) +
        path('M65 67h25v28l-6 6-17-4Z', '#77533e', brass) +
        path('m68 73 19 3m-15 1 1 17m7-17 1 18', 'none', brass, 0.8),
    ),
  () =>
    path('M13 94V34l5 3v60Zm58 0 4-61 5 2-3 61Z', metal, ink) +
    path('M16 43q29-12 61-2m-61 7q30-13 61-2m-60 8q32-14 59-3m-59 8q32-14 59-4', 'none', '#c8aacc', 1.25) +
    path('m14 37 3-8 5 9Zm59-4 5-9 4 11Z', '#9ccdc9', brass, 1),
]
const tailoring = [
  'm33 106 9-2-2 10-8 3Z',
  'M35 79 62 74l7 43-30 7-7-25Z',
  'm38 77 12 5 13-11 6 30-17 14-16-9Z',
  'm39 79 11 4 11-10-5 25 10 23-14-9-17 8 9-26Z',
  'M34 79l12 2-6 24-10-4Z M60 74l5 4 5 24-8 1Z',
  'm42 83 14-9 9 5-24 28-8-5Z',
  'M34 82 62 74l8 44-36 6Z',
  'M28 79l12-8 13 9 9-12 10 9-16 18-17-5-13 18Z',
]
export type Mood = 'idle' | 'combo' | 'cheer' | 'tense' | 'victory'
let newFigure: typeof figure | undefined
export async function loadNewAlchemists() {
  newFigure ??= (await import('./newAlchemists')).newFigure
}
export function figure(id: number, size: number, mood?: Mood, full = false): string {
  if (id >= costumes.length) return newFigure?.(id, size, mood, full) ?? figure(0, size, mood, full)
  const [color, dark, light, skin, coat] = costumes[id]
  const hairColor = [
    '#e4d8b3',
    '#5e4141',
    '#cdc5a9',
    '#433649',
    '#d6d5bc',
    '#51413b',
    '#67463c',
    '#333a50',
  ][id]
  const faceLight =
    path('m33 40 10-6 16 1-6 6-4 12-6 1-8-5Z', '#f4ceab88') +
    path('m33 52 7 1 3 2-7 1Z M54 52l8-3-2 4-5 2Z', '#b9786888')
  const eyes =
    id === 1 || id === 4
      ? oval(41, 49, 5, 4, glass, metal, 1.8) +
        oval(57, 47, 5, 4, glass, metal, 1.8) +
        path('m46 48 6-1', 'none', metal, 1.8)
      : path('m35 46 4-2 5 1m9-2 5-2 5 1', 'none', '#69483d', 1.3) +
        path('M35 49q5-5 10-1-4 5-9 2zM53 47q5-5 10-2-3 6-9 4Z', '#f1e3c6', ink, 0.72) +
        oval(41, 48.8, 1.9, 2.3, '#35666b', ink, 0.6) +
        oval(58, 46.9, 2.05, 2.4, '#35666b', ink, 0.6) +
        oval(41.5, 48, 0.7, 0.7, '#fffbe6') +
        oval(58.5, 46, 0.7, 0.7, '#fffbe6')
  const beard =
    id === 1
      ? path('M30 51 38 55l9-3 10 2 10-6-1 13-13 12-13-6-6 1Z', '#6b4b42', ink) +
        path('m37 58 5 6m4-7 2 9m10-11-4 9', 'none', '#d09866')
      : id === 2
        ? path('M37 54q7-1 12-3 7 3 15-2-1 9-13 7-8 5-14-2Z', hairColor, ink)
        : ''
  const trim =
    path('M22 100 37 73 49 80l15-12 12 23-8-8 2 23 6 17-14-3-8-23-3 22-17 5 6-27-8 13z', dark) +
    path('m32 122 10-36 9-6 10-11m-3 31 8 21m-32-11 7-17', 'none', light, 1.1)
  const caps =
    id === 0 || id === 3
      ? path(
          id === 0 ? 'm25 36 17-11 20-2 5 7-16 2-18 10z' : 'm25 31 15-9 19-5 5 8-20 4-13 8z',
          dark,
          brass,
          0.8,
        )
      : path('m27 32 14-7 23-3 5 4-23 2-16 9z', dark, brass, 0.85)
  const sleeve = path('m21 90 7-9 7 6-6-3-4 7 11 9-7-1Z', light) + path('m33 103 16-3-2 4-11 2z', dark)
  const hems =
    path('m26 120 10-2 2-7m19-29 6 11-1 15 6 11m-25-12-6 9m0-9-4 6', 'none', light, 0.9) +
    path('m28 122 9-2 3-11m20-3 7 13', 'none', brass, 0.65) +
    path('m40 82-5 8 6 2 5-12Z', light, ink, 0.6)
  const hat = group(
    id === 5 ? 'translate(0 -1)' : 'translate(0 -7)',
    path(headgear[id], id === 5 ? hairColor : color, ink, 1.6) +
      path(headgear[id], 'url(#plate-enamel)') +
      caps +
      path(
        id === 0
          ? 'm17 44 18-9 8-15 13-5m-34 33 28-8 24 3m-33-18 4-9 5 2'
          : id === 3
            ? 'm9 45 26-13 7-15m-14 27 33-11 20 1'
            : 'm25 33 14-7 17-3m-22-4 5-4',
        'none',
        light,
        0.82,
      ) +
      stone(id === 3 ? 52 : 55, id === 3 ? 24 : 28, 3.8, [0, 4, 2, 3, 1, 0, 4, 1][id]),
  )
  const stitches = path('M36 69q10 6 20 1m-20 2 8 4m-16 7 5-8', 'none', '#f2c297', 0.7)
  return svg(
    mood && !full ? '12 3 78 80' : '0 0 100 132',
    oval(50, 126, 39, 3, '#14232c') +
      silhouettes[id]() +
      path(coat, color, ink, 2) +
      path(coat, 'url(#plate-enamel)') +
      trim +
      hems +
      path(
        tailoring[id],
        ['#795c48', '#815e4b', '#b39263', '#77668a', '#676a76', '#bcb99a', '#835d4a', '#ab91ac'][id],
        brass,
        0.8,
      ) +
      path(tailoring[id], 'url(#hatching)') +
      path('m37 61 3 11 10 9 12-13-5-13z', skin, ink) +
      path('M30 36q8-13 28-10l11 11-3 15-5 9-11 6-12-5-7-10-4-1-3-9 5-1Z', skin, ink, 1.8) +
      path('m48 62 10-6 5-13 4-5-1 14-6 10-10 4z', '#91685b') +
      faceLight +
      path('m49 48-2 6 3 1m-6 4q5 1 9-2', 'none', '#774d42', 1.1) +
      group('translate(0 -2)', path(hair[id], hairColor, ink, 1.2)) +
      (mood === 'cheer' || mood === 'victory'
        ? path('M35 49q4-8 10-1m8-2q5-7 10-1', 'none', ink, 2.3)
        : eyes) +
      beard +
      (mood === 'cheer' || mood === 'victory'
        ? path('m42 56 15-2q-6 14-15 2Z', '#763f3c', ink, 1) + path('m44 56 11-1-3 3h-6Z', '#fff0d6')
        : mood === 'tense'
          ? path('m34 43 10 3m9-3 9-5m-17 22q4-5 9-2', 'none', ink, 1.9) +
            path('M67 44q8 9 3 12-7 2-3-12Z', '#a6f0ef', '#376d83', 0.9)
          : '') +
      hat +
      path('m30 67 9-5q8 7 20 4l6 3-16 10-11-2-9 11-4-6 9-11z', id === 0 ? '#bd7859' : light, ink, 1.2) +
      path('m27 83 12 11 17-2 4 8-21 6-20-13z', color, ink, 1.5) +
      stitches +
      sleeve +
      path('m50 94 7-4 6 2 2 4-8 5-7-2z', skin, ink) +
      tools[id]() +
      stone(46, 81, 3, 2) +
      path('m53 93 4-2 4 1-1 2-4 1Zm-1 4 5-2 3 1-6 3Z', skin, ink, 0.8) +
      (mood === 'victory'
        ? path('m64 72 5-8 1-9q5-4 6 2v7l7-2q6 0 4 6l-4 9-11 2-8-2Z', skin, ink, 2) +
          path('m60 72 6-3 5 11-7 3Z', color, brass, 1.2)
        : ''),
    size,
    'figure',
  )
}
