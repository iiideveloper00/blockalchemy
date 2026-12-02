import { icon } from '../render/icons'
import { brass, dial, glass, metal, oval, path, sparkle, stone, svg } from '../render/engraving'

export const esc = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export const labelled = (art: string, label: string, cls = '') =>
  `<span class="art-label ${cls}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${art}</span>`
export function control(act: string, body: string, label: string, cls = '', n?: number, disabled = false) {
  return `<button type="button" data-act="${act}" ${n === undefined ? '' : 'data-n="' + n + '"'} class="${cls}" aria-label="${esc(label)}" title="${esc(label)}" ${disabled ? 'disabled' : ''}>${body}</button>`
}
export const iconControl = (act: string, key: string, label: string, cls = 'iconbtn', n?: number, size = 24, disabled = false) =>
  control(act, icon(key, size), label, cls, n, disabled).replace('<button ', '<button data-hold-label ')
export const emblem = (key: string, size = 24) =>
  svg(
    '0 0 48 48',
    oval(24, 24, 21, 21, '#22313d', metal, 1) +
      dial(24, 24, 18) +
      `<g color="${brass}" transform="translate(12 12)">${icon(key, 24)}</g>`,
    size,
  )
export const gem = (lit: boolean, tint: number, size = 24) =>
  svg(
    '0 0 32 32',
    lit
      ? stone(16, 16, 13, tint)
      : path('m16 3 10 9-2 11-8 6-9-6-2-11Z', '#2e3944', '#707479', 1) +
          path('m5 12 11 4 10-4m-10 4v12', 'none', '#586470', 0.8),
    size,
  )
export function dailyBadge(played: boolean) {
  return svg(
    '0 0 62 48',
    '<g color="#ead39c" transform="translate(10 4)">' + icon('calendar', 42) + '</g>' +
      (played ? oval(49, 36, 9, 9, glass, brass) + path('m45 36 3 3 5-6', 'none', '#203639', 2) : ''),
    56,
  )
}
