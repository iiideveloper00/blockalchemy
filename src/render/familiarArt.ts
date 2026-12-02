import { brass, group, ink, oval, path, sparkle, svg } from './engraving'

export type Mood = 'idle' | 'place' | 'cheer' | 'combo' | 'sleep' | 'sad' | 'win' | 'grow' |
  'wink' | 'twirl' | 'heart' | 'bow' | 'pounce' | 'flutter' | 'flare' | 'sniff' | 'bristle' | 'kindle'

export const familiarView = '2 3 88 82'
export const signatureMoods = ['pounce', 'flutter', 'flare'] as const

const colors = [
  ['#46435e', '#74708e', '#a29ab3', '#f3d98e'],
  ['#526e81', '#78939e', '#ccddd5', '#f4db93'],
  ['#b55844', '#ee9d60', '#ffd88b', '#fff2ba'],
]

export function familiarArt(kind: number, stage: number, mood: Mood = 'idle', aim = [0, 0]) {
  const [dark, mid, light, eye] = colors[kind]
  const outline = (d: string, fill = dark) => path(d, fill, ink, 1.6)
  const happy = ['cheer', 'combo', 'win', 'grow', 'heart', 'flutter', 'flare', 'kindle'].includes(mood)
  const shut = ['sleep', 'sad', 'bow', 'sniff'].includes(mood)
  const eyes = (x: number, wink: boolean) => {
    if (shut || wink) return path(`M${x - 3} 43q3 4 6 0`, 'none', ink, 1.5)
    if (happy) return path(`M${x - 3} 44q3-7 6 0`, 'none', ink, 1.7)
    return '<g class="familiar-eye">' + oval(x, 42, 3.5, 4.7, eye, ink, 1) +
      oval(x + aim[0], 42 + aim[1], 1.4, 2.7, ink) + '</g>'
  }
  const tail = outline('M45 65q31 4 29-17-1-7 4-7 10 0 8 15-3 21-35 18Z', mid)
  const cat = outline('M31 48q19-7 25 8 9 25-18 23-21-1-18-16 1-9 11-15Z') +
    oval(34, 73, 8, 4, mid, ink, 1)
  const owl = outline('M20 54q15-9 32 0l6 6-8 15-13 4-14-4-8-15Z') +
    oval(37, 65, 12, 12, light, mid, 1) + path('m29 64 4 4 4-4 4 4 4-4m-12 8 4 3 4-3', 'none', mid, 1)
  const flame = outline('M20 45q-14 21 5 31 16 8 31-4 9-9 2-30Z', dark)
  const wings = mood === 'bristle'
    ? outline('M22 63 7 58 13 55 6 45 16 48 13 40 25 50M52 63l16-5-6-4 8-10-10 4 3-8-14 10', light)
    : happy
    ? outline('M22 63Q7 66 5 48q9 8 19 6m27 8q15 4 18-14-9 8-19 6', mid)
    : kind === 1 ? outline('M23 57q-15 1-5 16 9-3 10-12m23-4q15 1 5 16-9-3-10-12', mid) : ''
  const head = kind === 0
    ? outline('M15 39l2-19 15 10h11l14-10 3 21q3 19-22 19T15 39Z') +
      path('m20 26 8 7-8 3Zm33 0-8 7 9 3Z', '#c18b93') + oval(37, 49, 13, 7, mid)
    : kind === 1
      ? outline('M15 19l12 12q9-6 21 0l13-12-4 20q4 21-20 21T16 39Z', mid) +
        outline('M37 38q-12-14-19 0-5 14 13 16l6 4 6-4q18-2 13-16-7-14-19 0Z', light)
      : outline('M15 48q-6-14 5-26 1 11 8 10 13-8 10-24 14 6 15 22 5 1 8-7 11 20-1 32-15 17-37 4Z', mid) +
        path('M24 53q-6-8 2-16l4 5q10-6 10-18 7 6 7 15l7-5q8 18-7 23-14 5-23-4Z', light)
  const mouth = kind === 1
    ? path('m34 47 4 5 4-5-4-2Z', '#d08d55', ink, 0.8)
    : path(happy ? 'M34 49q4 8 8 0Z' : mood === 'sniff' ? 'M29 47q3-2 5 1l-2 2Z' : 'M34 49q2 3 4 0 2 3 4 0',
      happy || mood === 'sniff' ? '#b06b77' : 'none', ink, 1.3)
  const regalia = stage < 1 ? '' : [
    path('M21 52q16 11 32 1l3 7q-13 11-30 4l-6 14-5-5-7 3 8-19Z', '#438d80', brass, 1.2) +
      path('M13 70l9 3m-11 1 9 3', 'none', '#bee4cb', 1.4),
    path('M18 53q19 20 38 0M24 60q13 16 27 0', 'none', brass, 2.3) +
      oval(37, 69, 8, 8, '#376e80', brass, 1.2) + sparkle(37, 69, 7, '#ffeb90'),
    path('M47 72q15 0 19-17 9 3 12-12 15 19-6 33-12 9-25 5Z', '#ed8950', brass, 1.2) +
      path('M55 77q14-4 21-19 4 11-21 19Z', '#fff1a3'),
  ][kind]
  const aura = stage < 2 ? '' : [
    oval(38, 15, 22, 6, 'none', '#e6b3ff', 2.3) + sparkle(13, 22, 5, '#f5bcfa') + sparkle(68, 23, 7, '#edd2ff'),
    oval(37, 14, 24, 7, 'none', '#a3e1dd', 2) + sparkle(36, 8, 7, '#fff0a2') + sparkle(67, 37, 7, '#b9fff0'),
    path('M13 45q-3-23 25-35 24 7 27 34', 'none', '#ffba75', 2.4) + sparkle(70, 29, 8, '#ffe38d') + sparkle(10, 31, 5, '#ffc97e'),
  ][kind]
  const bow = mood === 'sniff' ? 'translate(-6 2) rotate(-18 37 53)'
    : shut ? 'rotate(12 37 53) translate(0 4)'
    : mood === 'place' ? `translate(${aim[0] * 3} ${aim[1] * 3}) rotate(${aim[0] * 7} 37 51)` : ''
  const pose = mood === 'sleep' ? 'translate(0 16) scale(1 .82)' : mood === 'win' ? 'translate(0 -8)'
    : mood === 'twirl' ? 'rotate(-16 37 76)' : mood === 'combo' || mood === 'pounce' ? 'rotate(8 37 76)' : ''
  const accents = mood === 'sleep'
    ? path('M53 37h9l-9 9h9m2-21h10l-10 10h10m1-24h12L75 22h12', 'none', '#f1e3ff', 2.6)
    : mood === 'heart' ? path('M59 21Q63 13 69 19q8-7 11 0 3 6-11 15-13-7-10-13Z', '#e88297', brass, 1.3)
    : mood === 'sniff' ? path('M9 47q3-5 6-2m-3 7q2-4 6-4', 'none', '#f1cfe3', 1.8) + sparkle(9, 37, 7, '#ffbede')
    : ['combo', 'grow', 'win', 'cheer', 'wink', 'bristle', 'kindle', ...signatureMoods].includes(mood)
      ? sparkle(74, 26, mood === 'combo' ? 11 : 8) + (mood === 'wink' ? '' : sparkle(11, 29, 7)) +
        (mood === 'combo' || mood === 'grow' || mood === 'flare' ? sparkle(58, 10, 7) + sparkle(79, 49, 6) : '') : ''
  const k = [0.81, 0.93, 1.05][stage] * (mood === 'kindle' ? 1.12 : 1)
  const body = (kind === 0 ? '<g class="familiar-tail">' + tail + '</g>' : '') +
    [cat, owl, flame][kind] + wings +
    group(bow, head + eyes(28, mood === 'wink' || mood === 'pounce') + eyes(47, false) + mouth) + regalia
  return svg(familiarView,
    oval(40, 80, 26, 5, '#11161d80') +
    `<g transform="translate(${37 * (1 - k)} ${80 * (1 - k)}) scale(${k})"><g class="familiar-motion">${group(pose, body)}</g></g>` +
    (mood === 'sleep' ? '' : aura) + accents, 92)
}
