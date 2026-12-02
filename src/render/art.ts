import { blastSvg, growthSvg } from './heroEffects'
import { surfaceSvg } from './finishes'
export { icon } from './icons'
import { form } from '../core/shapes'
import type { BestHand, Tile } from '../core/model'
import { palette, glyphs, forceMarks } from './palette'
export { palette, glyphs } from './palette'
export function handThumbnail(hand: BestHand, marks = true) {
  marks ||= forceMarks
  const width = Math.sqrt(hand.board.length)
  const signs = [
    'm5 3 2 4H3z',
    'M6.8 5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0',
    'm5 2.5 2.5 2.5L5 7.5 2.5 5z',
    'm5 2 1 2 2 1-2 1-1 2-1-2-2-1 2-1z',
    'm3 3 4 4m0-4L3 7',
  ]
  const lit = new Set(hand.removed ?? hand.lines.flat())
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
        (i % width) * 10 +
        ' ' +
        Math.floor(i / width) * 10 +
        ')">' +
        tile +
        face +
        sign + growthSvg(hand.growth?.[i] ?? 0, 7.3, 3, .32) +
        (hand.blast === i ? blastSvg(5, 5, .33) : '') + '</g>'
      )
    })
    .join('')
  return '<svg class="hand-thumb" viewBox="0 0 ' + width * 10 + ' ' + width * 10 + '" aria-hidden="true">' + squares + '</svg>'
}
export function tileSvg(t: Tile, mirror = false, marks = true, material = 0, marker?: import('../core/events/festival').Schedule['marker']) {
  marks ||= forceMarks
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
          (material && marks && !t.marked ? '<circle cx="9" cy="9" r="3.7" fill="'+p[0]+'"/>' : '') +
          (t.marked && marker ? '<path d="' + marker.path + '" fill="' + marker.mid + '" stroke="' + marker.shade + '" stroke-width=".7"/><path d="' + marker.shine + '" fill="none" stroke="' + marker.light + '" stroke-linecap="round" stroke-width="1.3"/>' : '') +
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
