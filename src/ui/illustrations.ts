import { relicFormula, enchantRecipe, potionRecipe } from '../i18n/symbols'
import type { Offer } from '../core/model'
import { relics } from '../core/relics'
import { icon, tileSvg } from '../render/art'
import { instrument, specimen } from '../render/specimens'
import { brass, glass, metal, path, sparkle, svg } from '../render/engraving'
import { tr, set, offerDesc } from './views'

import { esc, labelled } from './controls'
export * from './controls'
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
