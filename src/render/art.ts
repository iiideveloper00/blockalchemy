import { surfaceSvg } from './finishes'
import { relicArt } from './portraits'
import { form } from '../core/shapes'
import type { BestHand, Tile } from '../core/model'
const paths: Record<string, string> = {
  addHome: 'M3 3h18v18H3zM7 12h10m-5-5v10',
  download: 'M12 2v13m-5-5 5 5 5-5M4 17v4h16v-4',
  rod: 'M2 9h20v6H2zM7 9v6m5-6v6m5-6v6',
  chain: 'm8 8 3-3q5-4 8 0t-1 8l-4 4m1-5-4 5q-5 4-8-1t3-9l3-2',
  rock: 'm3 16 4-10 8-3 6 8-4 9H6zM7 6l5 5 9 0m-9 0 5 9',
  column: 'M9 2h6v20H9zM9 7h6m-6 5h6m-6 5h6',
  row: 'M2 9h20v6H2zM7 9v6m5-6v6m5-6v6',
  prism: 'm12 2 10 18H2zM6 17l6-10 6 10',
  crossing: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
  dice: 'm4 5 12-3 6 5-2 12-12 3-6-6zM4 5l6 5 12-3m-12 3-2 12M8 6h.1m5-1h.1m1 9h.1m3-3h.1m-4 6h.1M5 12h.1m1 5h.1',
  target: 'M21 12a9 9 0 1 1-9-9m5 10a5 5 0 1 1-6-6m1 5 8-8m-3 0h3v3',
  journal: 'M4 3h14l3 3v15H5q-2 0-2-2V6q0-2 1-3zm3 0v18m3-12 3-3 3 3-3 4z',
  cloud: 'M4 18a4 4 0 0 1-1-8 5 5 0 0 1 9-3 4 4 0 0 1 7 4 3.5 3.5 0 0 1 1 7ZM3 21h12',
  lines: 'M3 5h18M3 11h18M3 17h18M7 4v3m5-3v3m5-3v3M7 10v3m5-3v3m5-3v3',
  mult: 'm5 18 5-12m2 12 6-12m-14 5h16m-17 4h16',
  cell: 'M3 6l9-4 9 4v11l-9 5-9-5zM3 6l9 5 9-5m-9 5v11',
  metal: 'm12 2 2 6 7 1-5 5 1 7-5-3-6 3 1-7-5-5 8-1z',
  infinity: 'M12 12q-6-10-10-3-3 7 4 8 4 0 6-5 6-10 10-3 3 7-4 8-4 0-6-5',
  gemdust: 'm12 2 3 5-3 5-3-5zM4 11l2 3-2 3-2-3zm13 4 2-4 3 4-3 4zM5 21h12',
  mystery: 'M8 8a4 4 0 1 1 7 2q-3 2-3 5m0 4h.01',

  grand: 'M3 9h18M5 10q-2 10 7 11 9-1 7-11M3 12H1v3h4m16-3h2v3h-4M8 7l-2-3 4 1 2-4 2 4 4-1-2 3z',
  elite: 'm12 2 3 5 5-2-2 7H6L4 5l5 2zM4 14h16M6 15q0 7 6 7t6-7m-8 1 2 3 2-3',
  chest: 'M3 11V8q0-5 5-5h8q5 0 5 5v3zm0 2h18v8H3zm6-10v8m6-8v8m-5 1h4v4h-4z',
  camp: 'm3 21 17-4m-16 0 17 4M8 16q-5-4 1-10-1 4 2 4 3-3 2-8 9 9 4 14m-7 0q-1-3 3-6 0 3 2 5',
  omen: 'M2 12q10-13 20 0-10 13-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0m-3-9v2m0 14v2M3 5l2 2m14 10 2 2',
  citadel:
    'M2 21h20M4 20V10L2 8l3-5 3 5-2 2v4h3V6l3-5 3 5v8h3v-4l-2-2 3-5 3 5-2 2v10M9 20v-3l3-3 3 3v3M11 8h2',
  flask: 'M9 3h6m-5 0v6L4.6 18a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3L14 9V3M8 15h8',
  book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  star: 'm12 2 2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z',
  gear: 'm10 3 4 0 .6 2.5 2 .9 2.3-.9 2 3.4-1.8 1.7v2.8l1.8 1.7-2 3.4-2.3-.9-2 .9L14 21h-4l-.6-2.5-2-.9-2.3.9-2-3.4L5 13.4v-2.8L3.1 9l2-3.4 2.3.9 2-.9zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  sun: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'm14 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  x: 'm6 6 12 12M18 6 6 18',
  play: 'm8 4 12 8-12 8z',
  moon: 'M19 16A8 8 0 0 1 9 5a8 8 0 1 0 10 11z',
  award: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v5m-4 2h8',
  list: 'M9 6h11M9 12h11M9 18h11M3 6l1 1 2-3M3 12l1 1 2-3M3 18l1 1 2-3',
  gem: 'm12 2 9 8-9 12-9-12zM3 10h18M8 10l4 12 4-12-4-8z',
  stats: 'M4 20h17M6 16v-5m6 5V4m6 12V8',
  lock: 'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  check: 'm4 12 5 5L20 6',
  coin: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-8-4 3 4-3 4-3-4z',
  bag: 'M8 3h8l-2 4q7 6 6 11-1 4-8 3-7 1-8-3-1-5 6-11zM8 8h8',
  pause: 'M8 5v14m8-14v14',
  fire: 'M13 2q2 6 6 10 3 7-5 10 3-4-1-8-1 4-4 5l1 3q-8-2-6-9 1-3 5-7-1 4 1 5 4-3 3-9z',
  rotate: 'M4 10a8 8 0 1 1 1 8M4 4v6h6',
  drop: 'M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13z',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-6-5-2 7-5 3 2-7z',
  reflect: 'M12 2v3m0 3v3m0 3v3m0 3v2M3 18l6-12v12Zm18 0L15 6v12Z',
  frost: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9-5v6l4 2',
  leaf: 'M4 19Q1 6 20 3q1 18-14 15m-3 4L16 8',
  wand: 'm4 20 12-12 3 3L7 23zM6 3v6M3 6h6m8-5v4m-2-2h4',
  pot: 'M4 9h16M5 10q-3 10 7 11 10-1 7-11M3 12q-4 4 2 5m15-5q4 4-1 5M9 6q-2-2 0-4m5 5q3-2 1-5',
  sand: 'M6 3h12M6 21h12M7 4q0 5 5 8-5 3-5 8m10-16q0 5-5 8 5 3 5 8',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q5 4 0 8m3-11q7 7 0 14',
  shop: 'M3 9l2-6h14l2 6q-2 4-5 1-2 3-4 0-2 3-4 0-3 3-5-1zm2 3v9h14v-9M9 21v-6h5v6',
  share: 'M12 15V2m-5 5 5-5 5 5M5 12v9h14v-9',
  hand: 'M4 14l4 3V6q1-3 3 0v6-8q2-2 3 0v8-6q2-2 3 0v7-3q2-2 3 0v6l-3 6H9z',
}
export function icon(key: string, size = 20) {
  if (key.startsWith('relic-')) return relicArt(Number(key.slice(6)), size)
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (paths[key] ?? paths.star) +
    '"/></svg>'
  )
}
export const palette = [
  ['#ffae89', '#dd635a', '#7d3844'],
  ['#a0ebf4', '#4baac9', '#285979'],
  ['#a2f8c8', '#48b99c', '#266756'],
  ['#ffdf91', '#d4a04d', '#85552e'],
  ['#b5b5c8', '#787587', '#454255'],
]
export const glyphs = ['△', '○', '◇', '☆', '×']
export function handThumbnail(hand: BestHand, marks = true) {
  const signs = [
    'm5 3 2 4H3z',
    'M6.8 5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0',
    'm5 2.5 2.5 2.5L5 7.5 2.5 5z',
    'm5 2 1 2 2 1-2 1-1 2-1-2-2-1 2-1z',
    'm3 3 4 4m0-4L3 7',
  ]
  const lit = new Set(hand.lines.flat())
  const squares = hand.board
    .map((e, i) => {
      const color = palette[e]
      const fill = color ? color[lit.has(i) ? 0 : 1] : '#24323c'
      const outline = hand.drop.includes(i) ? '#fff7d4' : color ? color[2] : '#303c47'
      const tile =
        '<rect x="1" y="1" width="8" height="8" rx="1.25" fill="' +
        fill +
        '" stroke="' +
        outline +
        '" stroke-width=".75"/>'
      const face = color
        ? '<path d="m2 2 1.3 1.3h3.3L8 2Z" fill="' +
          color[0] +
          '"/><path d="M2 8h6L7 6.9H3Z" fill="' +
          color[2] +
          '"/>'
        : ''
      const sign =
        marks && color
          ? '<path d="' + signs[e] + '" fill="none" stroke="' + color[2] + '" stroke-width=".7"/>'
          : ''
      return (
        '<g transform="translate(' +
        (i % 8) * 10 +
        ' ' +
        (i >> 3) * 10 +
        ')">' +
        tile +
        face +
        sign +
        '</g>'
      )
    })
    .join('')
  return '<svg class="hand-thumb" viewBox="0 0 80 80" aria-hidden="true">' + squares + '</svg>'
}
export function tileSvg(t: Tile, mirror = false, marks = true, material = 0) {
  const s = form(t, mirror),
    p = palette[t.element]
  return (
    '<svg class="tile-art" viewBox="0 0 ' +
    s.w * 18 +
    ' ' +
    s.h * 18 +
    '" style="--w:' +
    s.w +
    ';--h:' +
    s.h +
    '" aria-hidden="true">' +
    s.cells
      .map(
        ([x, y]) =>
          '<g transform="translate(' +
          x * 18 +
          ' ' +
          y * 18 +
          ')"><rect x="1" y="1" width="16" height="16" rx="3" fill="' +
          p[1] +
          '" stroke="' +
          p[0] +
          '"/><path d="m2 2 3 3h8l3-3" fill="' +
          p[0] +
          '" opacity=".6"/><path d="m2 15 3-3h8l3 3" fill="' +
          p[2] +
          '" opacity=".75"/><path d="m2 3 2.3 3v5L2 14Zm14 1-2.2 2v6l2.2 2Z" fill="' +
          p[0] + '" opacity=".32"/><path d="m3 3 5-.4m4.8 12.8 1.5-.4" stroke="#fff8da" opacity=".7" stroke-width=".55"/>' +
          (material ? surfaceSvg(material) : '') +
          (material && marks ? '<circle cx="9" cy="9" r="3.7" fill="'+p[0]+'"/>' : '') +
          (marks
            ? '<text x="9" y="11.5" text-anchor="middle" font-size="7" fill="' +
              p[2] +
              '">' +
              glyphs[t.element] +
              '</text>'
            : '') +
          '</g>',
      )
      .join('') +
    '</svg>'
  )
}
export const relicIcon = (id: number) => 'relic-' + id
const jewel = (x: number, y: number, side: number, color: number) => {
  const [a, b, c] = palette[color]
  return (
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    side / 20 +
    ')"><path d="m0 5 10-5 10 5-10 6z" fill="' +
    a +
    '"/><path d="m0 5 10 6v12L0 17z" fill="' +
    b +
    '"/><path d="m10 11 10-6v12l-10 6z" fill="' +
    c +
    '"/><path d="m2 6 8 4 7-4" fill="none" stroke="white" opacity=".55"/></g>'
  )
}
export function labArt() {
  const stars = Array.from({ length: 39 }, (_, i) => {
    const x = 12 + ((i * 97) % 396),
      y = 10 + ((i * 43) % 195)
    return i % 6 === 0
      ? '<path d="M' + x + ' ' + (y - 3) + 'v6m-3-3h6" stroke="#dcbe82" opacity=".65"/>'
      : '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i % 3 === 0 ? 1.2 : 0.7) +
          '" fill="#b4b7be" opacity=".6"/>'
  }).join('')
  const ticks = Array.from(
    { length: 72 },
    (_, i) => '<path d="M210 14v' + (i % 6 ? 3 : 7) + '" transform="rotate(' + i * 5 + ' 210 132)"/>',
  ).join('')
  return `<svg class="lab-art" viewBox="0 0 420 254" aria-hidden="true"><defs>
 <radialGradient id="halo"><stop stop-color="#548b85" stop-opacity=".36"/><stop offset=".65" stop-color="#536475" stop-opacity=".15"/><stop offset="1" stop-color="#323749" stop-opacity="0"/></radialGradient>
 <linearGradient id="brass" x2=".9" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#715742"/><stop offset=".24" stop-color="#edcd85"/><stop offset=".46" stop-color="#926a3c"/><stop offset=".68" stop-color="#e4b76c"/><stop offset="1" stop-color="#5f4436"/></linearGradient>
 <linearGradient id="body" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="#151e32"/><stop offset=".22" stop-color="#46716b"/><stop offset=".38" stop-color="#29494a"/><stop offset=".7" stop-color="#192a39"/><stop offset=".9" stop-color="#34504e"/><stop offset="1" stop-color="#131d2a"/></linearGradient>
 <radialGradient id="brew"><stop stop-color="#c3fff0"/><stop offset=".32" stop-color="#76e2c5"/><stop offset=".72" stop-color="#3ba99c"/><stop offset="1" stop-color="#18535e"/></radialGradient>
 <linearGradient id="steam" x2="0" y2="1"><stop stop-color="#a5eadb" stop-opacity="0"/><stop offset="1" stop-color="#87e4c1" stop-opacity=".72"/></linearGradient>
 <filter id="glow"><feGaussianBlur stdDeviation="4"/></filter></defs>
 <ellipse cx="210" cy="134" rx="186" ry="130" fill="url(#halo)"/>${stars}
 <g fill="none" stroke="#baa674" opacity=".31" stroke-width=".75"><circle cx="210" cy="132" r="114"/><circle cx="210" cy="132" r="102" stroke-dasharray="2 6"/><circle cx="210" cy="132" r="91"/><path d="m210 24 94 162H116zM210 238l-93-161h186z" opacity=".45"/>${ticks}
 <path d="M26 158h63m243 0h62M210 5v16m-6-8h12"/></g>
 <g opacity=".7" fill="none" stroke="#ab9164"><path d="m73 82 18-15 19 10m208-12 21 16 16-7"/><circle cx="73" cy="82" r="2"/><circle cx="91" cy="67" r="2"/><circle cx="339" cy="81" r="2"/></g>
 <ellipse cx="210" cy="233" rx="110" ry="8" fill="#080e18" opacity=".75"/><ellipse cx="210" cy="231" rx="96" ry="5" fill="none" stroke="#776044" stroke-dasharray="43 6 2 7" opacity=".6"/>
 <g fill="none" stroke="url(#steam)" stroke-linecap="round" class="vapour"><path d="M192 143c-31-22 32-27 9-53-14-18-9-32 0-42" stroke-width="3"/><path d="M226 145c41-30-19-39 7-64 12-12 15-29 2-37" stroke-width="2"/><path d="M209 140c25-20-20-20-3-45" stroke-width="7" filter="url(#glow)"/></g>
 <g class="crystals">${jewel(191, 48, 19, 2)}${jewel(201, 53.5, 19, 2)}${jewel(211, 59, 19, 2)}${jewel(201, 64.5, 19, 2)}
 ${jewel(165, 87, 16, 3)}${jewel(173, 91.5, 16, 3)}${jewel(165, 96, 16, 3)}
 ${jewel(237, 90, 18, 1)}${jewel(246, 85, 18, 1)}${jewel(246, 74, 18, 1)}
 ${jewel(208, 106, 15, 0)}${jewel(215.5, 110, 15, 0)}</g>
 <g fill="none" stroke-linejoin="round"><path d="M142 150c-31-24-44 9-21 23l22 6m135-29c31-24 44 9 21 23l-22 6" stroke="#342c2d" stroke-width="11"/><path d="M142 149c-31-24-44 9-21 23l22 6m135-29c31-24 44 9 21 23l-22 6" stroke="url(#brass)" stroke-width="6"/></g>
 <path d="m161 205-8 20q-1 5 6 3l16-16m74-7 10 20q1 5-6 3l-16-16" fill="url(#brass)" stroke="#74583d"/>
 <path d="M139 140q-14 48 13 66 19 14 58 15 40-1 58-15 27-20 13-66z" fill="url(#body)" stroke="#9e875f" stroke-width="1.5"/>
 <g fill="none" stroke="#ac9970"><path d="M140 154q70 31 140 0m-141 4q71 31 142-1M148 199q64 34 124-1" opacity=".68"/><path d="m148 165 10 12 8-6 10 12 10-7m49-1 9 7 11-12 8 5 9-12" opacity=".46"/></g>
 <ellipse cx="210" cy="143" rx="76" ry="19" fill="#70563c" stroke="#e6c182" stroke-width="2"/><ellipse cx="210" cy="141" rx="70" ry="15" fill="#172f39" stroke="#ab9967" stroke-width="2"/><ellipse cx="210" cy="143" rx="65" ry="11" fill="url(#brew)"/><ellipse cx="210" cy="142" rx="53" ry="7" fill="none" stroke="#b8f7db" opacity=".55"/><ellipse cx="210" cy="140" rx="44" ry="5" fill="#8affdd" opacity=".4" filter="url(#glow)"/>
 <g stroke="url(#brass)" fill="#1a353c"><path d="m210 159 19 20-19 25-19-25z" stroke-width="3"/><path d="m210 170 9 10-9 12-9-12z"/><path d="m210 173 4 7-4 6-4-6z" fill="#95ddbd"/></g>
 <g class="brew-bubbles" fill="#9fe5c9"><circle cx="179" cy="120" r="2"/><circle cx="231" cy="111" r="1.5"/><circle cx="220" cy="132" r="2.5"/><path d="m181 62 1.4 4.6 4.6 1.4-4.6 1.4L181 74l-1.4-4.6L175 68l4.6-1.4z"/></g></svg>`
}
