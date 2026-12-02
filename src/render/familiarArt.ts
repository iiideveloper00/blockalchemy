import { brass, group, ink, oval, path, sparkle, svg } from './engraving'

export type Mood = 'idle' | 'place' | 'cheer' | 'combo' | 'sleep' | 'sad' | 'win' | 'grow' |
  'wink' | 'twirl' | 'heart' | 'bow'

const colors = [
  ['#46435e', '#74708e', '#a29ab3', '#f3d98e'],
  ['#526e81', '#78939e', '#ccddd5', '#f4db93'],
  ['#b55844', '#ee9d60', '#ffd88b', '#fff2ba'],
]

export function familiarArt(kind: number, stage: number, mood: Mood = 'idle', aim = [0, 0]) {
  const [dark, mid, light, eye] = colors[kind]
  const outline = (d: string, fill = dark) => path(d, fill, ink, 1.6)
  const happy = ['cheer', 'combo', 'win', 'grow', 'heart'].includes(mood)
  const shut = ['sleep', 'sad', 'bow'].includes(mood)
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
  const wings = happy
    ? outline('M22 63Q7 66 5 48q9 8 19 6m27 8q15 4 18-14-9 8-19 6', mid)
    : kind === 1 ? outline('M23 57q-15 1-5 16 9-3 10-12m23-4q15 1 5 16-9-3-10-12', mid) : ''
  const head = kind === 0
    ? outline('M15 39l2-19 15 10h11l14-10 3 21q3 19-22 19T15 39Z') +
      path('m20 26 8 7-8 3Zm33 0-8 7 9 3Z', '#c18b93') + oval(37, 49, 13, 7, mid)
    : kind === 1
      ? outline('M16 26l11 5q9-6 21 0l12-5-3 13q4 21-20 21T16 39Z', mid) +
        outline('M37 38q-12-14-19 0-5 14 13 16l6 4 6-4q18-2 13-16-7-14-19 0Z', light)
      : outline('M15 48q-6-14 5-26 1 11 8 10 13-8 10-24 14 6 15 22 5 1 8-7 11 20-1 32-15 17-37 4Z', mid) +
        path('M24 53q-6-8 2-16l4 5q10-6 10-18 7 6 7 15l7-5q8 18-7 23-14 5-23-4Z', light)
  const mouth = kind === 1
    ? path('m34 47 4 5 4-5-4-2Z', '#d08d55', ink, 0.8)
    : path(happy ? 'M34 49q4 8 8 0Z' : 'M34 49q2 3 4 0 2 3 4 0', happy ? '#b06b77' : 'none', ink, 1.3)
  const mantle = stage >= 1 ? path('M22 55q15 10 31-1l2 6q-16 11-33 1l-5 8-5-5Z', '#54877f', brass, 1) : ''
  const crown = stage === 2 ? path('m26 29-1-13 9 5 4-10 5 10 9-5-3 13Z', '#d9ad62', ink, 1.1) +
    sparkle(38, 24, 3) + oval(38, 62, 3, 3, '#f5bf6e', ink, 1) : ''
  const bow = shut ? 'rotate(12 37 53) translate(0 4)'
    : mood === 'place' ? `translate(${aim[0] * 3} ${aim[1] * 3}) rotate(${aim[0] * 7} 37 51)` : ''
  const pose = mood === 'sleep' ? 'translate(0 16) scale(1 .82)' : mood === 'win' ? 'translate(0 -8)'
    : mood === 'twirl' ? 'rotate(-16 37 76)' : mood === 'combo' ? 'rotate(8 37 76)' : ''
  const accents = mood === 'sleep'
    ? path('M60 31h7l-7 8h7m2-20h8l-8 9h8m2-21h9l-9 10h9', 'none', '#e5d7fc', 1.8)
    : mood === 'heart' ? path('M59 21Q63 13 69 19q8-7 11 0 3 6-11 15-13-7-10-13Z', '#e88297', brass, 1.3)
    : ['combo', 'grow', 'win', 'cheer', 'wink'].includes(mood)
      ? sparkle(71, 26, mood === 'combo' ? 9 : 6) + (mood === 'wink' ? '' : sparkle(11, 29, 5)) +
        (mood === 'combo' || mood === 'grow' ? sparkle(58, 10, 5) + sparkle(79, 49, 5) : '') : ''
  const k = [0.78, 0.9, 1][stage]
  const body = (kind === 0 ? '<g class="familiar-tail">' + tail + '</g>' : '') +
    [cat, owl, flame][kind] + wings + mantle +
    group(bow, head + eyes(28, mood === 'wink') + eyes(47, false) + mouth + crown)
  return svg('0 0 92 92',
    oval(40, 80, 26, 5, '#11161d80') +
    `<g transform="translate(${37 * (1 - k)} ${80 * (1 - k)}) scale(${k})"><g class="familiar-motion">${group(pose, body)}</g></g>` +
    accents, 92)
}
