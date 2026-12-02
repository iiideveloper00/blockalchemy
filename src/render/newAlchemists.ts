import type { Mood } from './alchemists'
import { brass, group, ink, metal, oval, path, sparkle, stone, svg } from './engraving'

function gardenerKit() {
  return path('M67 108 78 51l3 1-11 57Z', metal, ink, 1.5) +
    path('M78 60Q62 57 65 46q13 1 13 14Zm1-7q1-14 15-14-1 13-15 14Z', '#689a77', brass) +
    group('translate(79 43)', oval(0, -5, 3, 5, '#ffd6ba') + oval(5, 0, 5, 3, '#f8a3a2') +
      oval(-5, 0, 5, 3, '#f8a3a2') + oval(0, 5, 3, 5, '#ffd6ba') + stone(0, 0, 3, 2)) +
    path('M15 108q-9-9 2-16l13 2 3 16q-6 9-18-2Zm2-16q-8-15 7-12l4 14', '#a37b58', ink, 1.4) +
    path('m16 100 15 3m-14 3 13 3', 'none', brass)
}

function sapperKit() {
  return path('M66 106 82 65q1-3 5-1l1 4-18 42Z', '#a97d56', ink, 1.5) +
    path('M80 71q-10-8-6-17l9 8 13-5-3 10-10 5Z', metal, ink, 1.5) +
    path('m14 91 22 3-2 25-23-4Z', '#974f45', ink, 1.5) +
    path('m13 100 22 4m-23 4 22 4m-14-16 3-7q2-6 8-3', 'none', brass, 1.4) +
    sparkle(32, 84, 3)
}

export function newFigure(id: number, size: number, mood: Mood = 'idle') {
  const garden = id === 8
  const color = garden ? '#538875' : '#a3614c'
  const light = garden ? '#c7d5a6' : '#e9b77e'
  const dark = garden ? '#335957' : '#593c43'
  const skin = garden ? '#b67e60' : '#d49976'
  const hair = garden ? '#5b4247' : '#4c333b'
  const coat = garden ? 'M34 64Q17 68 13 89l9 12-7 23 20 4 15-4 26 4 7-10-12-24 11 3-5-18-18-15Z' :
    'M35 64 20 72 12 88l10 12-5 25 24 2 14-5 23 4-9-24 13 3 6-14-17-19-13-8Z'
  const cap = garden ? 'M10 39q19-10 23-26 3-11 21-9 17 2 19 22l15 4q-10 9-29 9-27 10-49 0Z' :
    'M24 30 26 16l11-5 6-7 18 1 11 8 2 8 12 7-5 8-19-4-26 9Z'
  const smile = mood === 'cheer' || mood === 'victory'
  const eyes = smile ? 'M36 48q4-6 9-2m8 0q4-6 9-2' : mood === 'tense' ? 'm35 46 10 2m8-2 9-4m-22 8h1m16-2h1' :
    mood === 'combo' ? 'm34 47 10-3m9 1 10 2m-22 2h1m15-1h1' : 'm35 48 9-2m9 0 9-2m-21 5h1m15-2h1'
  const mouth = smile ? 'M43 56l13-2q-4 12-13 2Z' : mood === 'tense' ? 'M44 59q4-5 9-3' :
    mood === 'combo' ? 'M43 56q7 0 11-4-1 7-8 7Z' : 'M44 57q6 1 10-3'
  const tool = garden ? gardenerKit() : sapperKit()
  return svg(
    '0 0 100 132',
    oval(50, 127, 40, 3, '#15252d') +
      path(coat, color, ink, 2) + path(coat, 'url(#plate-enamel)') +
      path('m31 74 14 9 15-10 8 39-16 14-20-5 5-25-10-7Z', dark, brass, .8) +
      path('m32 76 13 13 14-13m-16 16-3 24m14-21 8 24M21 109l12-2m32 10 9 4', 'none', light, 1.4) +
      path('m25 82-6 10 12 11 19-4 5 7-22 8-17-12-4-12Z', color, ink, 1.4) +
      path('m48 101 9-6 7 4-5 7-7 1Z', skin, ink, 1) +
      path('m39 55 22-4-1 17-11 12-10-10Z', skin, ink, 1.4) +
      path('M29 31q7-16 25-14 19 4 15 23-1 16-17 24l-9 1-13-10-5-11Z', skin, ink, 1.7) +
      path('M26 36q-6 9-2 20t-4 13q10 3 18-13l-4-17 10-8 19-2 4 14 5-10-5-14-23-5Z', hair, ink, 1.2) +
      path('M33 53q8 3 11 1l-4 6Z', '#f0b293') +
      path(eyes, 'none', ink, 1.9) +
      path('m49 46-3 7 4 1', 'none', '#714841', 1.1) +
      path(mouth, smile || mood === 'combo' ? '#783f41' : 'none', '#65403b', 1.2) +
      path(cap, color, ink, 1.5) + path(cap, 'url(#plate-enamel)') +
      path('M26 31q21-13 44-8l5 5q-26-2-42 10Z', dark, brass, 1) +
      (garden
        ? path('M48 26q-1-13 11-14 0 10-11 14Zm0 0q-10-1-11-9 9 0 11 9Z', light, brass)
        : oval(44, 24, 8, 5, '#74969a', metal, 1.5) + oval(60, 21, 7, 5, '#74969a', metal, 1.5) +
          path('m52 23 2-1m-14 1 5-2m13 0 4-2', 'none', light, 1.2)) +
      path('m35 66 11 6 14-8 5 5-14 10-13-2-11 7-3-6Z', light, ink, 1.4) +
      (mood === 'victory' ? group('rotate(12 65 102)', tool) : tool) +
      (mood === 'combo' ? sparkle(87, 33, 8) : mood === 'cheer' ? sparkle(19, 50, 7) :
        mood === 'tense' ? path('M75 44q6 8 1 11-5-1-1-11Z', '#a6e1dc', '#528591') :
        mood === 'victory' ? sparkle(16, 47, 8) + sparkle(87, 27, 11) : '') +
      stone(49, 84, 3.5, garden ? 2 : 0),
    size,
    'figure',
  )
}
