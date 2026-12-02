import './workshopScene.css'
import { alchemists, dayKey } from '../core/model'
import type { Save } from '../core/profile'
import { dailyBondLimit, growth } from '../core/workshop'
import { familiarNames, workshopWords } from '../i18n/workshop'
import { familiarArt, type Mood } from '../render/familiarArt'
import { furnishedLayers } from '../render/furnishings'
import { workshop } from '../render/scenes'
import { lng, tr } from './common'
import { control, labelled } from './controls'
import { asset, currentFestival } from './eventCatalog'

export const ww = (key: keyof typeof workshopWords) => workshopWords[key][lng]
export const companionName = (kind: number) => familiarNames[kind][lng]
const stageText = (stage: number) => ww('stage').replace('{n}', String(stage + 1))
export function chooseFamiliar(s: Save) {
  const w = s.profile.workshop, stage = growth(w.bond)
  return `<div class="familiar-choices" role="group" aria-label="${ww('choose')}">${familiarNames.map((_, i) =>
    control('pickFamiliar', familiarArt(i, stage) + '<b>' + companionName(i) + '</b>',
      companionName(i), 'familiar-choice' + (w.familiar === i ? ' chosen' : ''), i)).join('')}</div>`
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
    ? familiarArt(w.familiar, growth(w.bond)).replace('<svg ', '<svg x="237" y="207" ')
      .replace('width="92" height="92"', 'width="78" height="78"') : ''
  return workshop(hero, sky.pot, sky.frame, overlay ?? (festival && asset(festival, festival.workshop)), furnishedLayers(worn), pal)
}
export function sceneStage(s: Save, worn: number[], tools = '', editable = false) {
  const w = s.profile.workshop
  const pet = editable || w.familiar < 0 ? '' : control('petFamiliar', '', ww('pal') + ' · ' + companionName(w.familiar), 'home-familiar')
  return `<div class="workshop-stage">${labelled(sceneArt(s, worn, undefined, editable), tr('workshop'))}${tools}${pet}</div>`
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
  el.innerHTML = familiarArt(familiar, growth(bond), mood, gaze)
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
export function playReaction(x: number, y: number, width: number, lines: number, combo: number, grew: boolean) {
  clearTimeout(reactionTimer)
  activity()
  pendingGrowth ||= grew
  show('place', [Math.sign(x - (width - 1) / 2) * 1.6, Math.sign(y - (width - 1) / 2)])
  reactionTimer = setTimeout(() => {
    if (lines) react(combo >= 3 ? 'combo' : 'cheer', pendingGrowth ? 420 : 1650)
    else if (pendingGrowth) react('grow', 1700)
    else show('idle')
  }, lines ? 130 : 570)
}

export function enhanceHome(panel: HTMLElement, s: Save, edit: () => void) {
  if (s.profile.workshop.familiar < 0) {
    panel.insertAdjacentHTML('beforeend', chooseFamiliar(s))
    panel.classList.add('familiar-first-choice')
  } else {
    panel.insertAdjacentHTML('beforeend', sceneStage(s, s.profile.workshop.worn))
    mountFamiliar(panel, s, 'home')
  }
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
