import { firstSage, recipes } from '../core/fusion'
import { poolFor, type Profile } from '../core/profile'
import { relicElement, relics } from '../core/relics'
import { relicText } from '../i18n/catalog'
import { familiarArt, type Mood } from '../render/familiarArt'
import { icon } from '../render/icons'
import { instrument as relicArt } from '../render/instruments'
import { palette } from '../render/palette'
import { control, labelled, relicRecipe } from './illustrations'
import { tr, txt } from './common'
import { fw, fusionOrigin } from './fusion'
import './fusionShow.css'

export function recipeBook(p: Profile) {
  const pool = poolFor(p)
  const cells = recipes.map(([a, b], i) => {
    const found = p.recipes.includes(i)
    const locked = !pool.includes(a) || !pool.includes(b)
    const id = firstSage + i
    const part = (material: number) => {
      const seen = found || p.equipped.includes(material)
      const hue = palette[relicElement(material)]?.[0] ?? '#b1a4b9'
      return `<span class="recipe-part rarity-${relics[material].rarity}" style="--recipe-element:${hue}">${seen ? relicArt(material, 29) : '<i></i>'}</span>`
    }
    const output = found ? relicArt(id, 42) : '<span class="recipe-unknown">?</span>'
    return control('recipeInfo',
      `<span class="recipe-parts">${part(a)}<span aria-hidden="true">+</span>${part(b)}</span><span class="recipe-arrow">${icon('arrow', 13)}</span>${output}` +
      (locked && !found ? '<span class="recipe-lock">' + icon('lock', 15) + '</span>' : ''),
      found ? txt(relicText[id]) : tr('unknown') + ' ' + String(i + 1),
      'recipe-tile' + (found ? ' discovered' : ''), i, !found)
  }).join('')
  const progress = p.recipes.length + ' / ' + recipes.length
  return { count: recipes.length, cells, status: labelled(icon('pot', 18) + ' ' + progress, fw('book') + ' ' + progress) }
}

export function recipeDetail(id: number) {
  const title = txt(relicText[id]), desc = txt(relicText[id], true)
  return {
    title,
    body: labelled(relicArt(id, 104), title, 'detail-art') + fusionOrigin(id) +
      labelled(relicRecipe(id), desc) + '<p>' + desc + '</p>',
  }
}

export function showFusion(recipe: number, fresh: boolean, familiar: number, reduced: boolean) {
  const [a, b] = recipes[recipe], id = firstSage + recipe
  const scene = document.createElement('dialog')
  scene.className = 'fusion-scene' + (reduced ? ' still' : '')
  scene.setAttribute('aria-label', txt(relicText[id]))
  const mood: Mood = familiar === 1 ? 'flutter' : familiar === 2 ? 'flare' : 'pounce'
  const particles = Array.from({ length: 12 }, (_, i) => {
    const angle = i * Math.PI / 6
    return `<i style="--x:${Math.round(Math.cos(angle) * 116)}px;--y:${Math.round(Math.sin(angle) * 90)}px"></i>`
  }).join('')
  scene.innerHTML = `<button class="fusion-stage" aria-label="${tr('close')}" autofocus>
    <span class="fusion-material a">${relicArt(a, 64)}</span>
    <span class="fusion-material b">${relicArt(b, 64)}</span>
    <span class="fusion-pot">${icon('pot', 105)}</span>
    <span class="fusion-flash"></span><span class="fusion-sparks">${particles}</span>
    <span class="fusion-sage">${relicArt(id, 110)}</span>
    ${familiar < 0 ? '' : `<span class="fusion-familiar" data-mood="${reduced ? 'idle' : mood}">${familiarArt(familiar, 0, reduced ? 'idle' : mood)}</span>`}
    <span class="fusion-caption"><b>${txt(relicText[id])}</b>
    ${fresh ? '<small>' + fw('discovery') + ' ' + icon('gemdust', 16) + ' +5</small>' : ''}</span>
  </button>`
  document.body.append(scene)
  scene.showModal()
  scene.addEventListener('click', () => scene.close())
  const timer = window.setTimeout(() => scene.close(), reduced ? 750 : 1200)
  scene.addEventListener('close', () => {
    clearTimeout(timer)
    scene.remove()
  }, { once: true })
}
