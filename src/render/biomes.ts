import { group, oval, path, sparkle } from './engraving'

// A plate has a sky, an engraved middle distance, and a foreground silhouette.
// Static markup also serves as the landscape on the exported print.
export const biomes = [
  ['#172d3b', '#59918b', '#b4f2ce', '#315d63', '#162e39'],
  ['#253252', '#847c9f', '#f1dcad', '#515a7b', '#242c44'],
  ['#163d40', '#799a72', '#deedaa', '#3e6d5a', '#183b38'],
  ['#462d40', '#d28c68', '#ffdb94', '#8d5350', '#412f39'],
  ['#30345b', '#9b88a9', '#ffe1a8', '#65618b', '#302f4c'],
  ['#284463', '#85b7c1', '#dcfff2', '#668ba8', '#274659'],
  ['#233442', '#839598', '#f4dfac', '#506673', '#233545'],
  ['#2a234b', '#8a709c', '#f5ce97', '#5b456c', '#2b233e'],
] as const

const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const at = (x: number, y: number, scale: number, art: string) =>
  group(`translate(${x} ${y}) scale(${scale})`, art)
const line = (d: string, color: string, w = 0.8) => path(d, 'none', color, w)
function shard(x: number, y: number, height: number, tilt: number, ice = false) {
  const tint = ice ? ['#78a5bd', '#c5e5dd', '#41657e'] : ['#55b7a0', '#b9eed1', '#366d72']
  return group(
    `translate(${x} ${y}) rotate(${tilt}) scale(${height / 50})`,
    path('M-8 0-9-34-3-50 6-39 10-6 4 0Z', tint[0], tint[2]) +
      path('M-3-50-2-31 6-39Z M-9-34-2-31-1-3-6-6Z', tint[1]) +
      path('M-2-31 6-39 10-6 1-3Z', tint[2]) +
      line('M-3-47-2-31 1-4m-9-30 6 3', tint[1], 1.1),
  )
}
function pine(x: number, y: number, size: number, dark: string, edge: string) {
  return at(
    x,
    y,
    size,
    path(
      'M0-66-7-43-4-44-14-31-9-33-20-18-12-21-24-6-3-10-3 0H3l-1-10 21 5-11-15 9 3-14-18 7 3-12-15 5 3Z',
      dark,
    ) + line('M0-62-3-45l-4 5m7-4-5 9-5 3m8 3-8 7-5 1m11 3-9 5', edge),
  )
}
function island(x: number, y: number, scale: number) {
  return at(
    x,
    y,
    scale,
    path(
      'M-51 1-33-8-10-10 8-18 26-14 45-5 54-2 35 6 22 9 14 25 8 17-2 40-12 16-24 21-31 9Z',
      '#504c69',
    ) +
      path('M-51 1-29-7-12-8 8-18 25-13 22-7 43-4 53-2 26 1 6-3-13 3-28 2-37 5Z', '#a89a9e') +
      path('m-24 5 13 5 8 25-11-21-9 5Z M14 5l20-3-15 11-5 11Z', '#77708a') +
      line('m-36-1 21-4 9 1m19-8 12 2m-22 16 4 9m10-12 17-3', '#e3cba9'),
  )
}
function water(y: number, color: string) {
  return repeat(44, (i) => {
    const x = ((i * 127 + 11) % 438) - 12,
      h = y + ((i * 17) % 30)
    return line(`M${x} ${h}q7-1 ${9 + (i % 22)} 0`, color, 0.55 + (i % 2) * 0.35)
  })
}
function regionArt(id: number) {
  const [, , light, ridge, dark] = biomes[id]
  switch (id) {
    case 0:
      return (
        path(
          'M-5 108 22 90 46 88 64 66 81 70 99 97 140 115 176 120 218 112 257 95 284 88 341 92 377 72 431 67V154H-5Z',
          ridge,
        ) +
        line('m20 96 25-5 20-22 10 9m203 14 62 5 27-14', light) +
        shard(302, 109, 66, 7) +
        shard(294, 111, 37, -20) +
        shard(318, 109, 43, 25) +
        shard(64, 117, 36, -17) +
        shard(72, 117, 28, 17) +
        shard(387, 103, 47, -6) +
        path(
          'M0 114 30 109 53 111 77 115 103 110 130 117 161 118 188 126 213 132 251 124 267 110 291 107 312 110 343 100 366 103 393 90 424 88V156H0Z',
          dark,
        ) +
        path('m174 119 21 3 31 4-16 6 15 5 42 6-57-1-24-9 19-6Z', '#7fae9e') +
        repeat(19, (i) =>
          line(`M${264 + i * 8} ${116 - (i % 4) * 3 - i * 0.7}l${4 + (i % 7)} -2`, '#679e90'),
        ) +
        sparkle(307, 51, 4)
      )
    case 1:
      return (
        water(93, '#c4bed0') +
        path('M-5 118 24 112 55 116 69 125 105 129 142 153H0Zm305 25 35-24 38-6 50-20v61Z', dark) +
        path('M215 108q34 8 76-3l-11 10-46 2Z', dark, light) +
        line('M251 105V49l-20 55m20-52 32 50M223 110l56 1', light, 1.4) +
        path('M255 54q24 17 24 43l-24 4Z', '#d2be9d', dark) +
        path('m248 64-2 35-15 3Z', '#968fa2') +
        repeat(7, (i) => line(`M256 ${62 + i * 5}l${5 + i * 2} 5`, '#857d86')) +
        path('M317 106h110v5H317Zm8 5h4v23h-4Zm28 0h4v17h-4Zm50-5V69h4v37Z', dark) +
        line('M324 104V87q17 12 35-2 15 12 43-11', light) +
        oval(403, 74, 3, 5, light)
      )
    case 2:
      return (
        repeat(19, (i) =>
          pine(i * 24 - 9, 119 - ((i * 7) % 17), 0.48 + (i % 4) * 0.09, ridge, '#87a889'),
        ) +
        path('M0 121Q62 97 100 110T205 121q40-20 90-16l125-20v68H0Z', '#284d44') +
        path('M246 110v-6l8-6V74h-7l19-15 8-16 9 16 17 13-8 2v24l9 5v8Z', dark, light) +
        path('m250 71 24-12 22 12-20-6Z', '#99ad81') +
        path('M262 80h7v12h-7Zm13-2h6v12h-6Z', '#e4cc80') +
        pine(330, 123, 0.96, dark, '#76987e') +
        pine(363, 113, 1.42, dark, '#75967a') +
        pine(39, 133, 1.1, dark, '#648574') +
        pine(0, 129, 1.6, dark, '#648574') +
        line('M178 134q42-17 65-18t42-9m-114 29q36-7 43-12', '#9daf89')
      )
    case 3:
      return (
        path(
          'M-4 88h42l5-14 28-1 5 20 27 3 5 17 47 4 10 36H0Zm209 27 27-16 9-5 3-22 10-6 6-28 40-2 9 4 5 25 19 9 6 26 39 9 9 18 34 5v24H205Z',
          ridge,
        ) +
        path('m258 44 39-4 6 7-37 3-8 21-15 2 10-8Zm-22 47 54-9 18-15 14 5-30 18-44 6Z', '#dd9b79') +
        repeat(21, (i) => line(`M${241 + i * 3} ${100 - (i % 6) * 5}l${9 + (i % 16)} -2`, '#bc7b67')) +
        path(
          'm0 100 45 4 18 12 62 9 17 15 42 11H0Zm259 52 42-20 23-4 9-17 28-2 10-17 28-4 9-29 22-1v94Z',
          dark,
        ) +
        line('m186 140 37-10-21-5 22-7-11-3m-37 27 35-9 19-1', '#ffc180', 2) +
        water(142, '#92675d')
      )
    case 4:
      return (
        island(96, 90, 0.48) +
        island(361, 54, 0.52) +
        island(275, 90, 1) +
        island(30, 127, 0.9) +
        line('M267 73V53m-8 10h16m-12-5 8 11m-9-1 10-11', light, 1.1) +
        repeat(13, (i) =>
          line(`M${236 + i * 6} ${98 + (i % 3) * 4}v${6 + ((i * 11) % 32)}`, '#c7b7d2', 0.6),
        ) +
        repeat(9, (i) => sparkle(215 + i * 13, 108 + ((i * 13) % 29), 1 + (i % 2), light)) +
        path('M0 142q35-15 75-3t92 5 83 3 95-9 76-2v25H0Z', ridge)
      )
    case 5:
      return (
        path(
          'M0 114 33 89 79 93 110 79 155 96 196 74 218 78 233 96 281 56 299 69 320 42 336 67 352 68 376 97 425 89v64H0Z',
          '#82a9b9',
        ) +
        path('m272 70 9-14 18 13-6 10-8-10-8 12Zm29 4 19-32 16 25-9-3-7 7-4-12Z', '#d5ede6') +
        line('M0 31q94 45 181-8t160-1 87-8', '#87e2cb', 4) +
        line('M0 38q88 39 177-8t166-2 89-8', '#b0dfdb', 1.4) +
        path('M0 126 72 109 129 114 173 106 222 114 271 103 316 119 368 104 424 107v50H0Z', '#bfd5d4') +
        path('m113 128 61-11 36 3-40 2-23 8 46-2-57 8-38 6Zm125-15 32-7 33 12-40-6Z', '#688e9e') +
        shard(370, 127, 58, 19, true) +
        shard(358, 128, 36, -9, true) +
        shard(26, 132, 46, -15, true)
      )
    case 6:
      return (
        path(
          'm0 54 29 6 18 18 27 5 16 21 32 12 43 12H0Zm426-20-38 11-23 28-24 8-7 13-27 10-33 10-28 13h80l38-12 62 1Z',
          dark,
        ) +
        line('m11 62 18 4 21 20 23 5m281 7 17-10 19-27 22-12', '#97aaab') +
        water(115, '#a0b2b0') +
        path('m254 114 17-10 6-5 34 1 22 7 19 4-29 6Z', ridge) +
        path('m279 101 4-35h10l5 35Z', '#d2c8ad', dark, 1.2) +
        path('M281 65v-9l7-6 8 6v9Z', dark) +
        path('M284 58h8v5h-8Z', light) +
        path('m282 76 13 4v7l-14-5Z', '#8e6862') +
        path('m284 59-66-13 65 16Z', '#e4daad59')
      )
    default:
      return (
        path('M0 121q64-25 123 0t110-4 99 0 90-19v60H0Z', ridge) +
        group(
          'translate(275 64) rotate(-22)',
          oval(0, 0, 38, 38, '#463455', light, 1.2) +
            oval(0, 0, 31, 31, '#322943', '#a5889d') +
            oval(0, 0, 19, 19, '#ddac85') +
            oval(4, -2, 17, 17, '#3e304f') +
            oval(0, 0, 58, 12, 'none', light, 1.5) +
            oval(0, 0, 52, 9, 'none', '#b295a4') +
            sparkle(52, -6, 4),
        ) +
        repeat(7, (i) =>
          at(
            181 + i * 36,
            136 - (i % 3) * 5,
            0.4 + (i % 4) * 0.15,
            path('m-9 0 3-42 6-13 5 15 2 40Z', dark) + line('m-5-39 4-6v31', light),
          ),
        ) +
        path('M0 143q100-11 179 2t247-17v30H0Z', dark)
      )
  }
}
const plates: string[] = []
export function landscape(id: number) {
  if (plates[id]) return plates[id]
  const [sky, haze, light, ridge, dark] = biomes[id]
  const stars = repeat(64, (i) =>
    oval(
      (i * 137 + 17) % 421,
      (i * i * 11 + 7 * i + 9) % 98,
      i % 7 === 0 ? 1 : 0.57,
      i % 7 === 0 ? 1 : 0.57,
      light,
    ),
  )
  const mountains = path(
    'M-4 93 30 75 49 80 79 63 105 77 126 69 144 74 174 60 188 67 219 48 247 71 266 63 284 77 325 60 362 75 385 61 424 70V154H-4Z',
    ridge,
  )
  const moon =
    id === 7
      ? ''
      : oval(209, 48, 30, 30, 'none', light, 0.45) +
        oval(209, 48, 25, 25, 'none', light, 0.35) +
        oval(209, 48, 15, 15, light)
  const contours =
    '<g opacity=".28">' +
    line(
      'm31 76 18 7 29-17-11 13-9 3m33-11 15 9 18-8m44 0 7-8 16 8 27-20-10 14-8 5m49 4 18-8 18 13m32-9 9-7 27 13',
      light,
      0.65,
    ) +
    line('m66 80 11-4 3-7m128 4 11-7 3-8m94 17 10-6', light, 0.45) +
    '</g>'
  const constellation =
    '<g opacity=".5">' +
    line('M74 35l11-8 12 4 7-12 15 3m-22 9 14 6', light, 0.45) +
    [
      [74, 35],
      [85, 27],
      [97, 31],
      [104, 19],
      [119, 22],
      [111, 37],
    ]
      .map(([x, y]) => oval(x, y, 1.4, 1.4, light))
      .join('') +
    '</g>'
  plates[id] =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 152" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="biome-sky-${id}" x2=".2" y2="1"><stop stop-color="${sky}"/><stop offset=".78" stop-color="${haze}"/><stop offset="1" stop-color="${ridge}"/></linearGradient></defs><path fill="url(#biome-sky-${id})" d="M0 0h420v152H0z"/>${stars}${constellation}<g opacity=".75">${moon}</g><g opacity=".54">${mountains}</g>${contours}${regionArt(id)}${path('M0 140q23-10 49-4l24 6 27-2 41 12H0ZM321 152l34-11 31 1 34-15v25Z', dark)}</svg>`
  return plates[id]
}
