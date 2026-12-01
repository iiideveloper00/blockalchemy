import { brass, dial, glass, group, ink, metal, oval, path, sparkle, stone, svg } from './engraving'

const cast = (d: string, color: string) =>
  path(d, color, ink, 1.55) + path(d, 'url(#plate-enamel)', brass, 0.62)
const line = (d: string, color = brass) => path(d, 'none', color, 1.05)
const gemEye = (x: number, y: number) =>
  oval(x, y, 2.3, 1.8, '#c1ffee', ink, 0.7) + oval(x + 0.3, y, 0.65, 1.4, ink)
const coin = (x: number, y: number) =>
  oval(x, y, 4, 3, metal, brass, 0.7) + path(`m${x} ${y - 1.6} 1.5 1.6-1.5 1.5-1.5-1.5Z`, ink)
type Creature = { pose: string; back: string; front: string }
const creatures: (() => Creature)[] = [
  () => ({
    pose: 'translate(18 5) scale(.67)',
    back: cast(
      'm9 39 10-12 10 1 7 13 13-6 13-8 10 10 4 18-8 6-7-13-4 23-10 2-6-15-7 1-5 15-12-2-1-22-6 11-9-5Z',
      '#788981',
    ),
    front: line('m7 41 9-4 5 4-5 7-3 8m48-17 5 4-4 6m-25-2 5 5-5 4', '#d3c497') + stone(38, 47, 5, 0),
  }),
  () => ({
    pose: 'translate(8 -1) scale(1.02)',
    back: oval(41, 30, 21, 22, '#856c9c44') + sparkle(12, 31, 3) + sparkle(67, 14, 2),
    front:
      path('M4 62q13 4 24-4 10-9 24-1 9 5 17 0-10 12-22 5-8-5-17 2-14 9-26-2Z', '#94acb699') +
      line('M7 68q11 4 24-4m16 4q13 6 26-3', '#c4d2d6'),
  }),
  () => ({
    pose: 'translate(18 9) scale(.68)',
    back: cast(
      'm6 13 20 9 8 20-14-6-15 9 10-17Z M74 9 54 24l-8 18 15-9 13 4-8-11Z M6 48l17-5 9 5-11 13Z M72 45l-17-6-9 9 14 11Z',
      '#72a7b5',
    ),
    front: stone(39, 60, 9, 1) + line('m9 19 13 8m45-8-11 12m-44 20 10-4m44 0-9-2'),
  }),
  () => ({
    pose: 'translate(13 17) scale(.84)',
    back:
      cast('m19 42-16-9 2 17 12 8 7-3 21 10 12-3-4 9-11-3-12-7-11 2Z', '#b58b6e') +
      path('M45 34Q64 7 45 7q-9 0-12 10', 'none', brass, 2.1) +
      oval(33, 19, 4, 4, glass, brass),
    front: cast('m59 48 10-8-2 11-9 5Z', '#b39172') + gemEye(54, 39),
  }),
  () => ({
    pose: 'translate(39 30) scale(.53)',
    back:
      cast('M5 47q-1-25 21-32 20-9 35 11l8 17-7 13-8 2-1 11-8 2-4-12-15-2-5 13-10-1 1-14-7-2Z', '#85899a') +
      path(
        'm6 44 9-17 10 2 4 13-13 10Zm11-21 14-7 8 6-3 10-10-5Zm13 21 8-12 11 1 9 12-9 9Z',
        '#536574',
        brass,
        0.9,
      ),
    front: line('m9 53 14 3 16-1m-25 8 6 1m27 0 5-1'),
  }),
  () => ({
    pose: 'translate(23 4) scale(.57)',
    back:
      cast(
        'M5 20q10 1 26 20l8 4 9-6 8-17 16-7-7 21-4 9 9-5-11 15-13 4-9 14-7-6-12-3 8-8-13-4-8-12 11 4Z',
        '#bf9262',
      ) +
      oval(42, 19, 12, 12, '#dfb66d', brass) +
      dial(42, 19, 15),
    front:
      cast('m31 39 9 3 7-6-3 12-11 6Z', '#cd9965') + line('M10 28l17 21-12-7m53-16L53 47l10-6m-26 9-7 9'),
  }),
  () => ({
    pose: 'translate(15 13) scale(.78)',
    back: cast(
      'M4 68V27l5-5V10l7 4 7-6v18l-4 4v32h41V29l-5-5V9l9 6 8-7v16l5 5v38l-15 4-20-4-24 5Z',
      '#8a8b79',
    ),
    front:
      path('M22 48q18-7 35 0v15H23Z', '#24313a', brass, 1.1) +
      line('m27 48 1 12 2-4 1-9m5 0 1 14 2-5 1-9m7 0 1 14 2-4 1-9'),
  }),
  () => ({
    pose: 'translate(10 9) scale(.9)',
    back: cast('M6 59q-6-15 10-20l9 4 27-3 10-4q16 2 14 16l-10 11-20-3-16 2-14 4Z', '#aa9479'),
    front:
      cast('M35 50q8 9 19 7 12-3 13 2 1 9-12 9l3-4q-17 1-25-13Z', '#bc827b') +
      coin(15, 62) +
      coin(23, 65) +
      coin(68, 61) +
      coin(64, 58),
  }),
  () => ({
    pose: 'translate(17 -2) scale(.75)',
    back: cast(
      'M16 68Q3 56 20 46q13-7 26-4l1-8 11 0q9 22-21 25-9 1-10 5 12 8 25-2l10-13 8-6-1 14-6 10q-22 14-47 1Z',
      '#9a6f62',
    ),
    front: line('M20 60q6-7 16-8t14-6m-15 19 9 1 5-3 7-2', '#ffc48b') + sparkle(61, 23, 4, '#f2b382'),
  }),
  () => ({
    pose: 'translate(23 15) scale(.5)',
    back:
      cast(
        'M4 12 25 18l12 17 6 2 12-20 22-8-5 23-8 10 6 8-18 10-10-8-9 6-4 9-7-12-17-4 9-13-9-10Z',
        '#87bacb',
      ) +
      path(
        'm9 17 16 7 8 13-16-6Z M72 15l-10 15-13 8 9-16Z M13 47l12-7 9 8-9 6Z M51 46l10-7 4 8-10 6Z',
        '#667e9e',
        brass,
        0.8,
      ),
    front: stone(40, 51, 7, 1) + line('m11 22 7 4m48-4-7 6m-18 33-1 9m-4-4 9 1'),
  }),
  () => ({
    pose: 'translate(10 4) scale(.71)',
    back: cast('M13 70q-7-12 4-22l9-10 12 1 13 10 9 10-6 8-11-5-5 8-13-3Z', '#8c7780'),
    front:
      cast('M54 62q4-6 3-12 0-10 8-10t8 11q0 6 4 9l-1 3-22 2Z', '#c9a264') +
      oval(65, 65, 3, 3, metal) +
      line('M57 40V18q0-5 6-4l3 2M62 46l-2 9'),
  }),
  () => ({
    pose: 'translate(17 11) scale(.73)',
    back: cast(
      'M4 70q7-6 11-21l6-10-10-11 3-3 10 6-2-19 5 3 4 20 13 3 9-14 1-15 5 3 1 10 9-8 1 5-9 9-2 13 7 9q-3 13 10 19l-20-4 3 7-14-5-9 6-5-8-17 5 5-8Z',
      '#89977a',
    ),
    front:
      oval(40, 55, 8, 10, '#715f47', brass) +
      oval(40, 55, 4.8, 7, 'none', '#cdb890') +
      line('m37 59 4-9m-16 5-4 9m34-12 3 11'),
  }),
  () => ({
    pose: 'translate(14 11) scale(.8)',
    back:
      oval(40, 25, 22, 22, '#bf9763', brass) +
      oval(44, 22, 19, 20, '#242433', '#e9c480') +
      cast('M4 32l10-2 11 9h30l11-12 10 2-11 20-10 3 4 17-11-5-8 8-8-9-11 5 3-17-11-6Z', '#9b7660'),
    front: stone(40, 59, 6, 4) + line('m24 52-2 7m31-9 2 8m-16 7 1 4'),
  }),
  () => ({
    pose: 'translate(22 17) scale(.8)',
    back:
      cast('M38 52Q18 60 13 45 8 32 5 30l-3-15q11 2 15 13 3-14 14-17l-3 14-8 12q0 10 16 9Z', '#689ba7') +
      path(
        'M44 30Q29 22 34 9q2 8 9 10-3-12 7-16-4 12 0 19 3-10 9-12-6 12-5 19Z',
        '#a9dce0',
        '#6a9ab1',
        0.7,
      ),
    front: cast('M44 53q2 9-8 16 18 1 23-12Z', '#6899ac') + line('m5 20 8 12m13-14-7 12m2 17 10 4'),
  }),
]
// A different anatomy accompanies each engraved face, including the final two keepers.
export function keeperFigure(id: number, face: string, size: number) {
  const { pose, back, front } = creatures[id]()
  return svg(
    '0 0 80 76',
    oval(40, 69, 29, 3, '#19252d') + back + group(pose, face) + front,
    size,
    'keeper-figure',
  )
}
