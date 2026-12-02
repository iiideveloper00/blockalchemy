import './workshopScene.css'
import { alchemists, dayKey } from '../core/model'
import type { Save } from '../core/profile'
import { dailyBondLimit, growth } from '../core/workshop'
import { familiarNames, workshopWords } from '../i18n/workshop'
import { familiarArt, familiarView, signatureMoods, type Mood } from '../render/familiarArt'
import { furnishedLayers } from '../render/furnishings'
import { workshop, workshopHeight } from '../render/scenes'
import { lng, tr } from './common'
import { control, labelled } from './controls'
import { asset, currentFestival } from './eventCatalog'
import { icon } from '../render/icons'
import { dial, group, oval, path, sparkle } from '../render/engraving'

const floorBoards = Array.from({ length: 9 }, (_, i) => `M${i * 45} 270L${180 + (i - 4) * 145} 960`).join('')
const foreground = path('M0 270h360v690H0Z', '#28323a') +
  path('M0 270h360v12H0Z', '#615242', '#ac936a', 1) +
  path(floorBoards + 'M0 325h360m0 78H0m0 105h360m0 145H0m0 190h360', 'none', '#82745c70', 1) +
  group('translate(82 346) scale(1 .55)', oval(0, 0, 62, 47, '#30494d', '#ac936a', 1.2) +
    dial(0, 0, 44, '#b69a68') + sparkle(0, 0, 31, '#8ab9a88c')) +
  path('M6 275v685m348-685v685', 'none', '#a88f6270', 1.3)

export const ww = (key: keyof typeof workshopWords) => workshopWords[key][lng]
export const companionName = (kind: number) => familiarNames[kind][lng]
const stageText = (stage: number) => ww('stage').replace('{n}', String(stage + 1))
const portraitViews = ['18 26 55 52', '15 25 48 54', '15 20 52 61']
const sceneFamiliarView = (kind: number) => kind === 2 ? '2 -14 88 99' : familiarView
function choiceArt(kind: number, stage: number, mood: Mood) {
  const art = familiarArt(kind, stage, mood)
  return stage === 0 ? art.replace(familiarView, portraitViews[kind]) : art
}
export function chooseFamiliar(s: Save) {
  const w = s.profile.workshop, stage = growth(w.bond)
  return `<div class="familiar-choices" role="group" aria-label="${ww('choose')}">${familiarNames.map((_, i) =>
    control('pickFamiliar', `<span class="choice-portrait" data-mood="idle" style="--familiar-delay:${i * -0.68}s">${choiceArt(i, stage, 'idle')}</span><b>${companionName(i)}</b>`,
      companionName(i), 'familiar-choice', i).replace('<button ', '<button aria-pressed="false" ')).join('')}</div>`
}
export function previewFamiliar(root: HTMLElement, s: Save, kind: number) {
  const stage = growth(s.profile.workshop.bond)
  for (const button of root.querySelectorAll<HTMLButtonElement>('.familiar-choice')) {
    const id = Number(button.dataset.n), chosen = id === kind
    const portrait = button.querySelector<HTMLElement>('.choice-portrait')!
    button.setAttribute('aria-pressed', String(chosen))
    portrait.dataset.mood = chosen ? signatureMoods[id] : 'idle'
    portrait.innerHTML = choiceArt(id, stage, chosen ? signatureMoods[id] : 'idle')
  }
  const toolbar = root.querySelector('.homebar, .workshop-toolbar')!
  let confirm = toolbar.querySelector<HTMLButtonElement>('.familiar-confirm')
  if (!confirm) {
    const hammer = toolbar.querySelector<HTMLButtonElement>('[data-act="decorateWorkshop"]')
    const html = control('confirmFamiliar', icon('check'), tr('confirm'), 'iconbtn familiar-confirm', kind)
    if (hammer) {
      hammer.replaceWith(document.createRange().createContextualFragment(html))
    } else toolbar.insertAdjacentHTML('beforeend', html)
    confirm = toolbar.querySelector<HTMLButtonElement>('.familiar-confirm')!
  }
  confirm.dataset.n = String(kind)
}
export function bondStatus(s: Save) {
  const w = s.profile.workshop
  return `<div class="bond-status">${labelled('◆'.repeat(growth(w.bond) + 1), stageText(growth(w.bond)))}
    <progress aria-label="${ww('bond')}" max="${dailyBondLimit}" value="${dayKey() === w.day ? w.today : 0}"></progress></div>`
}

export function sceneArt(s: Save, worn: number[], overlay?: string, withFamiliar = false) {
  const { workshop: w, sky, preferredHero } = s.profile
  const festival = currentFestival()
  const hero = s.run ? alchemists.indexOf(s.run.hero) : preferredHero ?? 0
  const pal = withFamiliar && w.familiar >= 0
    ? familiarArt(w.familiar, growth(w.bond)).replace('<svg ', '<svg x="180" y="229" ')
      .replace('width="92" height="92"', 'width="160" height="154"')
      .replace(familiarView, sceneFamiliarView(w.familiar)) : ''
  return workshop(hero, sky.pot, sky.frame, overlay ?? (festival && asset(festival, festival.workshop)), furnishedLayers(worn), pal, foreground)
}
export function sceneStage(s: Save, worn: number[], tools = '', editable = false, showPal = editable) {
  const w = s.profile.workshop
  const pet = editable || w.familiar < 0 ? '' : control('petFamiliar', '', ww('pal') + ' · ' + companionName(w.familiar), 'home-familiar')
  return `<div class="workshop-stage">${labelled(sceneArt(s, worn, undefined, showPal), tr('workshop'))}${tools}${pet}</div>`
}
export function familiarPicker(s: Save) {
  return `<div class="familiar-picker">${sceneStage(s, s.profile.workshop.worn, '', true, false)}${chooseFamiliar(s)}</div>`
}
export function fitWorkshop(view: HTMLElement) {
  const stage = view.querySelector('.workshop-editor .workshop-stage')
  const scene = stage?.querySelector('.scene')
  if (!stage || !scene) return
  scene.insertAdjacentHTML('beforeend', `<g class="floor-inlay">${oval(0, 0, 147, 147, '#263f42', '#8b7860', 1.4) +
    dial(0, 0, 137, '#908066') + dial(0, 0, 118, '#678881') +
    path('M0-106 93 54H-93Zm0 212 93-160H-93Z', 'none', '#9e8e68', 1.5) + sparkle(0, 0, 39, '#96b5a387')}</g>`)
  const inlay = scene.querySelector('.floor-inlay')!
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width && height) {
      const room = Math.max(workshopHeight, 360 * height / width)
      scene.setAttribute('viewBox', `0 0 360 ${room}`)
      const depth = Math.min(154, Math.max(0, room - workshopHeight - 12))
      inlay.setAttribute('transform', `translate(180 ${room - depth / 2 - 5}) scale(${depth ? 1 : 0} ${depth / 300})`)
    }
  })
  observer.observe(stage)
  return observer
}

let mood: Mood = 'idle'
let gaze = [0, 0]
let reactionTimer: ReturnType<typeof setTimeout>
let sleepTimer: ReturnType<typeof setTimeout>
let pendingGrowth = false
const clicks: Mood[] = ['wink', 'twirl', 'heart', 'bow']
let lastClick = -1
let activeSave: Save | undefined
let activeView: HTMLElement | undefined
let canSleep = false

function show(m: Mood, aim = [0, 0]) {
  mood = m
  gaze = aim
  if (activeSave && activeView) paintFamiliar(activeView, activeSave)
}
function paintFamiliar(root: HTMLElement, s: Save) {
  const el = root.querySelector<HTMLElement>('.home-familiar, .hud-familiar, .outcome-familiar')
  if (!el || s.profile.workshop.familiar < 0) return
  const { familiar, bond } = s.profile.workshop
  el.dataset.mood = mood
  el.dataset.stage = String(growth(bond) + 1)
  el.style.setProperty('--familiar-speed', String(s.profile.settings.speed))
  const art = familiarArt(familiar, growth(bond), mood, gaze)
  el.innerHTML = el.classList.contains('home-familiar') ? art.replace(familiarView, sceneFamiliarView(familiar)) : art
}
export function activity() {
  clearTimeout(sleepTimer)
  if (!canSleep) return
  if (mood === 'sleep') show('idle')
  sleepTimer = setTimeout(() => show('sleep'), 20000)
}
export function mountFamiliar(root: HTMLElement, s: Save, surface: 'home' | 'board' | 'outcome' | 'other') {
  activeSave = s
  activeView = root
  const sleep = (surface === 'board' || surface === 'home') && s.profile.workshop.familiar >= 0
  if (sleep !== canSleep || surface === 'home') {
    canSleep = sleep
    activity()
  }
  if (surface === 'home' && (mood === 'win' || mood === 'sad')) react('idle')
  if (s.profile.workshop.familiar >= 0 && (surface === 'board' || surface === 'outcome')) {
    const target = surface === 'board'
      ? root.querySelector('.pilot-setting, .mode-vista')
      : root.querySelector('.clear-print .art-panel, .result-print .art-panel, .award-scene') ?? root.querySelector('.bar')
    if (target) {
      target.classList.add('familiar-anchor')
      const label = companionName(s.profile.workshop.familiar) + ' · ' + stageText(growth(s.profile.workshop.bond))
      target.insertAdjacentHTML('beforeend', labelled('', label, surface === 'board' ? 'hud-familiar' : 'outcome-familiar'))
    }
  }
  paintFamiliar(root, s)
}

export function react(m: Mood, hold = 1450) {
  clearTimeout(reactionTimer)
  if (m === 'grow') pendingGrowth = false
  show(m)
  if (m !== 'idle' || pendingGrowth) reactionTimer = setTimeout(() => {
    if (pendingGrowth) react('grow', 1700)
    else show('idle')
  }, hold)
}
export function pet() {
  lastClick = (lastClick + 1 + Math.floor(Math.random() * (clicks.length - 1))) % clicks.length
  react(clicks[lastClick])
}
export function playReaction(x: number, y: number, width: number, lines: number, combo: number, grew: boolean,
  hero?: { bloom: boolean; blast: boolean; armed: boolean }) {
  clearTimeout(reactionTimer)
  activity()
  pendingGrowth ||= grew
  const familiar = activeSave?.profile.workshop.familiar
  const special = familiar === 0 && hero?.bloom ? 'sniff' : familiar === 1 && hero?.blast ? 'bristle'
    : familiar === 2 && hero?.armed ? 'kindle' : undefined
  if (special) return react(special, 1650)
  show('place', [Math.sign(x - (width - 1) / 2) * 1.6, Math.sign(y - (width - 1) / 2)])
  reactionTimer = setTimeout(() => {
    if (lines) react(combo >= 3 ? 'combo' : 'cheer', pendingGrowth ? 420 : 1650)
    else if (pendingGrowth) react('grow', 1700)
    else show('idle')
  }, lines ? 130 : 570)
}

export function enhanceHome(panel: HTMLElement, s: Save, edit: () => void) {
  if (s.profile.workshop.familiar < 0) {
    panel.insertAdjacentHTML('beforeend', familiarPicker(s))
    panel.classList.add('familiar-first-choice')
  } else {
    panel.insertAdjacentHTML('beforeend', sceneStage(s, s.profile.workshop.worn))
    mountFamiliar(panel, s, 'home')
  }
  // Compress the scene vertically in short home panels so the arch and floor stay in frame.
  panel.querySelector('.workshop-stage .scene')?.setAttribute('preserveAspectRatio', 'none')
  panel.classList.add('workshop-ready')
  let press: { x: number; y: number; timer: ReturnType<typeof setTimeout> } | undefined
  function release() {
    clearTimeout(press?.timer)
    press = undefined
  }
  panel.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return
    release()
    press = { x: event.clientX, y: event.clientY, timer: setTimeout(() => { if (panel.isConnected) edit() }, 520) }
  })
  panel.addEventListener('pointermove', event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) release()
  })
  for (const action of ['pointerup', 'pointercancel', 'pointerleave']) panel.addEventListener(action, release)
  panel.addEventListener('contextmenu', event => event.preventDefault())
}
