import { relicFormula, enchantRecipe, potionRecipe } from '../i18n/symbols'
import type { Offer } from '../core/model'
import { relics } from '../core/relics'
import { icon, tileSvg } from '../render/art'
import { instrument, specimen } from '../render/specimens'
import { brass, dial, glass, metal, oval, path, sparkle, stone, svg } from '../render/engraving'
import { tr, set, offerDesc } from './views'

export const esc = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export const labelled = (art: string, label: string, cls = '') =>
  `<span class="art-label ${cls}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${art}</span>`
export function control(act: string, body: string, label: string, cls = '', n?: number, disabled = false) {
  return `<button type="button" data-act="${act}" ${n === undefined ? '' : 'data-n="' + n + '"'} class="${cls}" aria-label="${esc(label)}" title="${esc(label)}" ${disabled ? 'disabled' : ''}>${body}</button>`
}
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
export const relicRecipe = (id: number) => strip(relicFormula[id])
export const strip = (spec: string) =>
  '<span class="recipe" aria-hidden="true">' +
  spec
    .split(' ')
    .map((t) => (/^[a-z]+$/.test(t) ? icon(t, 16) : t === '→' ? icon('arrow', 12) : esc(t)))
    .join(' ') +
  '</span>'
export function offerArt(o: Offer, size: number) {
  if (o.kind === 'relic') return instrument(o.id, size)
  if (o.kind === 'enchant' || o.kind === 'potion') return specimen(o.kind, o.id, size)
  if (o.piece) return tileSvg({ ...o.piece, spin: 0 })
  return svg(
    '0 0 64 64',
    path('M12 32h21v21H12z', '#739c98', brass) +
      path('M16 36h13l-3 4H18Z', '#b5dacc') +
      path('M20 49 44 15l8-8 4 4-5 12-25 30Z', metal, '#252e37', 1.7) +
      path('m40 20 8 5-3 3-8-4Z', '#806657', brass) +
      sparkle(15, 20, 5),
    size,
  )
}
export function offerRecipe(o: Offer) {
  const body =
    o.kind === 'relic'
      ? relicRecipe(o.id)
      : strip(
          o.kind === 'enchant'
            ? enchantRecipe[o.id]
            : o.kind === 'potion'
              ? potionRecipe[o.id]
              : o.kind === 'add'
                ? 'bag +1 cell'
                : 'bag −1 cell',
        )
  return labelled(body, offerDesc(o))
}
export const rim = (id: number) => ' rarity-' + relics[id].rarity
export const rarityName = (id: number) => set('rarity', relics[id].rarity)
export function moonBadge(played: boolean) {
  return svg(
    '0 0 72 72',
    oval(36, 36, 31, 31, '#293745', metal, 1.6) +
      dial(36, 36, 27) +
      path('M41 15q-16 8-12 23 4 14 21 12-15 12-27-1-14-19 6-30Z', metal, brass, 0.8) +
      sparkle(48, 25, 4) +
      sparkle(43, 34, 2) +
      (played ? oval(56, 54, 10, 10, glass, brass) + path('m51 54 4 4 7-8', 'none', '#203639', 2) : ''),
    56,
  )
}
export function stars(n: number, total: number, size: number) {
  return labelled(
    Array.from({ length: total }, (_, i) =>
      svg(
        '0 0 32 32',
        path(
          'm16 2 4 9 10 1-8 7 2 10-8-5-9 5 2-10-7-7 10-1Z',
          i < n ? metal : '#27313c',
          i < n ? '#ffe0a0' : '#77777a',
          1.15,
        ) + (i < n ? path('m16 5 1 11 9-3-7 6 2 6-6-7-6 6 4-9-7-2 8-1Z', '#ffe8ac88') : ''),
        size,
      ),
    ).join(''),
    tr('starCount').replace('{n}', String(n)),
    'stars',
  )
}
export function mistRule() {
  return svg(
    '0 0 86 30',
    path('M2 23h82v4H2Z', '#775f4b', brass) +
      path('M9 12h7v7h7v4H9Z', glass, brass) +
      [28, 55]
        .map((x) => `<g transform="translate(${x} 1)" color="#c7cfdf">${icon('cloud', 27)}</g>`)
        .join(''),
    82,
    'mist-rule',
  )
}
