import './workshopEditor.css'
import { furnishings, furnishingsPerSlot, defaultFurnishing, slotFor } from '../core/workshop'
import type { Save } from '../core/profile'
import { heroText } from '../i18n/heroes'
import { furnishingNames, slotNames } from '../i18n/workshop'
import { icon } from '../render/icons'
import { furnishingArt } from '../render/furnishings'
import { control } from './controls'
import { ib, lng, set, tr, txt } from './common'
import { schedules, wordsFor } from './eventCatalog'
import { sceneStage, ww } from './workshopScene'

const icons = { award: 'award', star: 'star', heat: 'fire', festival: 'sun', hero: 'flask', login: 'calendar' }
const spot = [[9, 18], [89, 17], [86, 41], [51, 18], [12, 66], [89, 66]]
const slotIcons = ['left', 'next', 'book', 'moon', 'leaf', 'gem']
export const furnishingName = (id: number) => id === defaultFurnishing ? ww('standard') : furnishingNames[id][lng]

export function furnishingHelp(id: number) {
  const [kind, value, milestone] = furnishings[id]
  if (kind === 'award') return ww('awards').replace('{name}', set('achievement', value))
  if (kind === 'hero') return ww(kind).replace('{name}', txt(heroText[value]))
  if (kind === 'festival') return ww(kind).replace('{name}', wordsFor(schedules.find(s => s.id === value)!).name[lng])
    .replace('{n}', String(milestone + 1))
  return ww(kind).replace('{n}', String(value + Number(kind === 'star')))
}

function swatch(id: number, slot: number, owned: boolean, chosen: boolean) {
  const label = furnishingName(id)
  return control('furnishing', `<span class="furnishing-sample ${owned ? '' : 'locked'}">${furnishingArt(id, slot)}</span>` +
    (owned ? (chosen ? '<i>' + icon('check', 15) + '</i>' : '') : '<i>' + icon(icons[furnishings[id][0]], 15) + '</i>'),
    label, 'furnishing-key' + (chosen ? ' active' : ''), id)
}
export function editor(s: Save, draft: number[], slot: number) {
  const points = spot.map(([x, y], i) =>
    `<div class="slot-marker" style="--slot-x:${x}%;--slot-y:${y}cqw">${control('workshopSlot',
      icon(slotIcons[i] === 'left' ? 'back' : slotIcons[i], 20), slotNames[i][lng], 'slot-light' + (i === slot ? ' active' : ''), i)}</div>`
  ).join('')
  const swatches = slot < 0 ? '' : [defaultFurnishing, ...Array.from({ length: furnishingsPerSlot }, (_, i) => slot * furnishingsPerSlot + i)]
    .map(id => swatch(id, slot, id === defaultFurnishing || s.profile.workshop.owned.includes(id), draft[slot] === id)).join('')
  return `<header class="workshop-toolbar">${ib('back', 'back', tr('back'))}
    ${ib('familiarPicker', 'heart', ww('choose'))}${ib('workshopPhoto', 'camera', ww('take'))}
    ${ib('confirmWorkshop', 'check', ww('confirm'))}</header>
    <main class="workshop-editor">${sceneStage(s, draft, points, true)}
    <div class="furnishing-strip" aria-label="${slot < 0 ? '' : slotNames[slot][lng]}">${swatches}</div></main>`
}
export function collectionTiles(s: Save, start: number, count: number) {
  return furnishings.slice(start, start + count).map((item, n) => {
    const id = start + n
    const owned = s.profile.workshop.owned.includes(id)
    return control('workshopInfo',
      `<span class="furnishing-sample ${owned ? '' : 'locked'}">${furnishingArt(id, slotFor(id))}</span><i>${icon(owned ? 'check' : icons[item[0]], 15)}</i>`,
      furnishingName(id), 'cabinet-tile furnishing-key', id)
  }).join('')
}
