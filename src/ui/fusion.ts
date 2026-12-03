import { firstSage, ingredients, materials, partnerRecipe, readyToFuse, recipes } from '../core/fusion'
import type { Run } from '../core/model'
import { slots } from '../core/shop'
import { relicAtSeat, relicSeat } from '../core/relicSeats'
import { fusionWords } from '../i18n/fusion'
import { relicText } from '../i18n/catalog'
import { icon } from '../render/icons'
import { instrument as relicArt } from '../render/instruments'
import { familiarArt } from '../render/familiarArt'
import { control, labelled, rim } from './illustrations'
import { lng, tr, txt } from './common'
import './fusion.css'

export const fw = (key: keyof typeof fusionWords) => fusionWords[key][lng]
export function fusionGlyph(size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/></g><path fill="currentColor" d="m12 6 1.4 4.6L18 12l-4.6 1.4L12 18l-1.4-4.6L6 12l4.6-1.4Z"/></svg>`
}

export function fusionBadge(r: Run, id: number, discovered: number[]) {
  const i = partnerRecipe(r, id)
  return i < 0 ? '' : `<span class="fusion-badge" role="img" aria-label="${fw('book')}">${fusionGlyph(19)}
    ${discovered.includes(i) ? relicArt(firstSage + i, 22) : '<b aria-hidden="true">?</b>'}</span>`
}

export function fusionOrigin(id: number) {
  const parts = materials(id)
  if (!parts) return ''
  const [a, b] = parts.map(i => relicArt(i, 26))
  return '<div class="fusion-origin">' + fw('forgedFrom').replace('{a}', a).replace('{b}', b) + '</div>'
}

export function sageResults(r: Run) {
  if (!r.fusions?.length) return ''
  const icons = [...new Set(r.fusions)].map(i => {
    const id = firstSage + i
    return labelled(relicArt(id, 34), txt(relicText[id]))
  }).join('')
  return '<div class="sage-results">' + icons + '</div>'
}

export function fusionLinks(r: Run, guide = -1, actions = false) {
  let paths = '', buttons = '', lane = 0
  recipes.forEach((_, i) => {
    const [a, b] = ingredients(r, i)!
    if (a < 0 || b < 0) return
    const y = 5 + lane++ * 5, x1 = relicSeat(r, a) * 100 + 50, x2 = relicSeat(r, b) * 100 + 50
    const ready = !!(r.brewed && r.brewed & (1 << i))
    const line = `M${x1} 0V${y}H${x2}V0`
    paths += `<path class="${ready ? 'brewed' : 'brewing'}" d="${line}"/>`
    if (!ready) paths += `<path class="brew-light" d="${line}"/>`
    if (actions && readyToFuse(r, i)) buttons += control('fuse', fusionGlyph() + '<span>' + fw('fuse') + '</span>',
      fw('fuse') + ' · ' + txt(relicText[firstSage + i]), 'fusion-key', i)
  })
  if (!paths) return ''
  const tip = guide < 0 ? '' : control('dismissFusionTip',
    '<span class="guide-familiar">' + familiarArt(guide, 0, 'idle', [-1, 0]) + '</span>' + icon('hand', 16) + '<b>?</b>',
    tr('close'), 'fusion-tip')
  return `<svg class="fusion-links" viewBox="0 0 ${slots(r) * 100} 12" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>` +
    (buttons || tip ? '<div class="fusion-actions">' + buttons + tip + '</div>' : '')
}

export function fusionStation(r: Run, guide: number, extra?: string) {
  const links = fusionLinks(r, guide, true)
  if (!extra && !links && !r.relics.some(it => materials(it.id))) return ''
  const held = Array.from({ length: slots(r) }, (_, seat) => {
    const i = relicAtSeat(r, seat)
    const item = r.relics[i]
    return control('relic', item ? relicArt(item.id, 32) : icon('gem', 14),
      item ? txt(relicText[item.id]) : tr('emptySlot'),
      'held-tile' + (item ? rim(item.id) : ' vacant'), i < 0 ? slots(r) + seat : i)
  }).join('')
  return '<div class="held fusion-station" aria-label="' + tr('equipped') + '"><div class="fusion-inventory">' +
    '<div class="fusion-slots" style="--fusion-slots:' + slots(r) + '">' + held + links + '</div></div>' + (extra ?? '') + '</div>'
}
