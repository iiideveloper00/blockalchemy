import { brass, dial, glass, group, ink, metal, oval, path, sparkle, stone, svg } from './engraving'
import { relicGlyphs } from './relicGlyphs'
import { materials } from '../core/fusion'

// Eight legendary instruments are composed in a larger coordinate space than the HUD glyphs.
const legends: Record<number, () => string> = {
  4: () =>
    path(
      'm31 2 5 17 12-10-4 13 15-2-11 11 14 5-16 4 6 14-13-8-5 17-6-18-13 10 5-15-17 3 12-13-12-4 17-3-4-14 12 9Z',
      metal,
      ink,
      1.6,
    ) +
    oval(32, 32, 12, 12, '#b96954', brass) +
    stone(32, 32, 10, 4),
  38: () =>
    path('m5 20 13 9 5-17 9 12 8-18 6 20 13-9-7 32-18 7-21-6Z', metal, ink, 1.5) +
    path('m10 27 10 8 5-12 7 11 8-15 4 14 10-7-6 16-16 4-17-4Z', '#7c535a', brass) +
    stone(32, 40, 7, 3) +
    stone(18, 40, 3, 1) +
    stone(47, 37, 3, 0) +
    path('m13 47 19 5 18-6', 'none', brass, 2),
  39: () =>
    group(
      'rotate(32 32 30)',
      path('m32 2 12 15H20z', '#c47f68', brass) +
        path('M22 17h20v27H22z', metal, ink, 1.5) +
        path('m23 22 17 9v6L23 28z', '#934f50', brass) +
        stone(32, 28, 4, 4) +
        path('m23 39-7 8 6-1 3 2h13l4-3 6 1-8-9z', '#689597', brass) +
        path('m26 46-2 12 6-6 3 12 5-17z', '#f6ce7d', '#bb794e'),
    ),
  67: () =>
    oval(32, 33, 23, 23, '#314e59', metal, 2.5) +
    dial(32, 33, 18) +
    group('rotate(-27 32 32)', oval(32, 32, 29, 11, 'none', brass, 2.4)) +
    group('rotate(58 32 32)', oval(32, 32, 22, 8, 'none', '#84cac5', 2)) +
    stone(33, 32, 9, 1) +
    sparkle(54, 16, 5),
  68: () =>
    path('M12 19q-9 32 16 34v4l-11 3h32l-12-4v-4q23-9 15-34l-3 2q6 25-16 28-21 0-18-26Z', metal, ink) +
    oval(32, 29, 22, 21, '#263343', brass, 1.8) +
    group('rotate(-35 32 29)', oval(32, 29, 10, 24, 'none', '#91bbb6', 3)) +
    group('rotate(28 32 29)', oval(32, 29, 23, 8, 'none', metal, 3)) +
    stone(32, 30, 6, 2),
  69: () =>
    path('M12 10h40l-6 21-11 10v10l12 5v3H17v-3l12-5V41L18 31Z', metal, ink, 1.8) +
    path('M16 14h16v22l-11-8Z', '#b57a97', brass) +
    path('M32 14h15l-5 15-10 7Z', glass, brass) +
    path('M14 16Q-1 10 7 26l13 7m30-18q15-4 8 9l-13 9', 'none', metal, 3) +
    stone(32, 38, 4, 3),
  70: () =>
    path(
      'm12 7 39-3 1 6-4 2-6 12-7 8 8 8 7 12 3 1 1 6-41 2-1-5 5-3 5-13 7-8-9-7-5-12-3-1Z',
      metal,
      ink,
      1.6,
    ) +
    path('m20 13 23-1-4 10-9 9-8-9zM30 35l11 10 4 8-24 2 4-13z', '#70acb0', brass) +
    path('m22 20 16 1-8 8zm2 30 7-10 10 11z', '#f2cf87') +
    path('M31 30v10', 'none', brass, 1.5),
  71: () =>
    oval(32, 33, 23, 23, '#3c4157', metal, 3) +
    dial(32, 33, 20) +
    path('m37 2-1 20 15-8-9 15 20 3-18 7 7 15-14-8-5 17-4-19-17 9 9-15-18-4 18-6-6-13 15 6Z', metal, ink) +
    path('m37 9-8 24 4 19 3-19Z', '#9cced2', brass) +
    stone(32, 32, 7, 3),
}
// Additional enamel inlays follow the shape of each glyph (coordinates in its original 24-unit die).
const inlays = [
  'm9 10 3-8 3 8Z',
  'm4 13 6-7 1 9Z',
  'M7 16h10l-1 3H8Z',
  'm13 13 4-6v12Z',
  '',
  'm8 6 4-3 3 3-3 3Z',
  'm5 9 13-1-6 3Z',
  'm5 14 5 1 2 3-8-1Z',
  'm4 17 12-12 2 2-12 12Z',
  'm4 12 5-6 2 1-6 6Z',
  'm3 14 2-5 3 5Z',
  'm5 5 3-1 7 5-2 2Z',
  'm6 10 4-5 2 5Z',
  'm6 17 6-5 3 2Z',
  'm3 8 9-5 8 5-8 4Z',
  'M6 15q4-3 7-1t5-1v5H6Z',
  'm7 15 2-6 7-2-4 7Z',
  'm6 9 6-6v9Z',
  'M7 12a5 5 0 0 1 10 0Z',
  'm10 10 4-2-2 6Z',
  'm10 14 3-11v15Z',
  'm4 12 4-6 5-1-4 5Z',
  'm4 9 6 4 8-4-4 7Z',
  'M3 14h4v3H3Z',
  'm5 5 3-2 8 5-3 4Z',
  'm6 10 11 1-3 4-6-1Z',
  'm5 12 5-3 4 3-4 4Z',
  'm6 13 12-10 2 2-10 11Z',
  'm7 6 8 1-4 7Z',
  'm4 13 5-2-1 8H3Z',
  'm4 10 7-6 3 1-8 9Z',
  'm6 6 4 3 1 3-6-2Z',
  'm7 18 4-11-1 10Z',
  'm14 4-6 7 2 5-5-5 5-7Z',
  'm8 14 9-11 3 2-10 11Z',
  'm6 7 12 1-2 3H8Z',
  'M4 7h4v10H4Z',
  'm5 4 14 1-3 2H8Z',
  '',
  '',
  'm5 5 5-2 6 4-4 1Z',
  'm5 16 11-12 2 1-11 13Z',
  'm7 6 4-2 3 2-3 6Z',
  'M11 4h3v6h6v2h-9Z',
  'm9 12 3-7v6l5 2-4 2Z',
  'm7 17 3-6h4l3 5Z',
  'm8 18 5-13 2 8-4-1Z',
  'm4 9 9-4 6 3-9 3Z',
  'm4 16 3-2 1 4-3 1Z',
  'm4 5 11-2 2 1-12 3Z',
  'm5 17 11-13 2 1-5 8Z',
  'm8 14 1-7 3-3-1 10Z',
  'm5 10 5-5 6 1-5 2-4 6Z',
  'm5 5 3-2 3 3-2 4Z',
  'M6 11h10v2H6Z',
  'm4 7 8-4 7 4-7 4Z',
  'm13 5 1 7-5 3 3-4Z',
  'm12 10 2 3 3 1-3 2-3-1Z',
  'M10 5h3v5h6v2h-8Z',
  'm7 9 5-5 5 5Z',
  'm6 17 6-7-4 9Z',
  'M4 12h5v4H4Z',
  'm13 15 3-2 2 4-4 1Z',
  'm4 8 8-4 5 2-4 3Z',
  'm5 5 6 3 1 10Z',
  'm11 5 2 5 4 1-5 2Z',
  'm7 10 9-1-3 3H8Z',
]
export function instrument(id: number, size: number) {
  const recipe = materials(id)
  if (recipe) {
    const hue = ['#ed8d70', '#87d9e5', '#9ddeab', '#ffd880'][id - 72] ?? '#f6bc83'
    return svg('0 0 64 64',
      oval(32, 32, 27, 27, '#302046', '#eebe65', 2) +
      oval(32, 32, 22, 22, '#443152', '#b58c52', 1) +
      '<g class="sage-orbit">' + sparkle(32, 5, 5) + sparkle(32, 59, 5) + '</g>' +
      group('translate(15 15) scale(1.4)', path(relicGlyphs[recipe[0]], hue, ink, 1.2)) +
      sparkle(47, 19, 7) + sparkle(20, 48, 5),
      size, 'instrument sage-instrument')
  }
  if (legends[id]) return svg('0 0 64 64', legends[id](), size, 'instrument')
  const d = relicGlyphs[id]
  const tint = ['#6cb6a5', '#9fb8c7', '#9e91c6', '#7ec4cf', '#d68e74', '#cead6f'][id % 6]
  return svg(
    '-1 -1 26 26',
    group('translate(.35 1)', path(d, ink, ink, 1.7)) +
      path(d, tint, ink, 1.6) +
      path(d, 'url(#plate-metal)', brass, 0.61) +
      path(inlays[id], id % 3 === 1 ? '#f1cf8a' : id % 3 === 2 ? '#eebf91' : '#a4ebe0', ink, 0.32),
    size,
    'instrument',
  )
}

// Each die has a body, a contrasting interior and fine engraved contours.
