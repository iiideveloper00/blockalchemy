import { alchemists, bosses, type Run } from '../core/model'
import { endingTitle, elementOf, type Highlight } from '../core/replay'
import type { Synth } from '../audio/synth'
import { regionNames } from '../i18n/atlas'
import { bossText } from '../i18n/catalog'
import { starTitles } from '../i18n/progression'
import { keeperSeals } from '../i18n/symbols'
import { biomes, landscape } from '../render/biomes'
import { palette } from '../render/palette'
import { releaseCanvas } from '../render/canvas'
import { loadGameFont } from '../render/gameFont'
import { keeperArt, eventArt } from '../render/portraits'
import { workshop } from '../render/scenes'
import {
  clamp,
  dial,
  ease,
  gold,
  highlightPainter,
  ivory,
  lettering,
  plate,
  sparks,
  tau,
  type Brush,
} from '../render/highlight'
import { fmt, lng, tr, txt } from './common'
import './cinema.css'

export type Scene =
  | { kind: 'legend'; clip: Highlight }
  | { kind: 'keeper'; r: Run }
  | { kind: 'voyage'; from: number }
  | { kind: 'ending'; r: Run; first: boolean }
const sealColors = ['#b9cfac', '#b8b7ef', '#90deed', '#efb988', '#a9b2cc', '#ecc56f', '#c3bf91',
  '#f5be72', '#ee997d', '#b0e8ed', '#cdb287', '#accc8d', '#ffc288', '#8cd6e3']
const view = (id: number) =>
  plate(landscape(id).replace('viewBox=', 'width="900" height="450" viewBox='), 900, 450)
function field(c: Brush, accent: string) {
  const glow = c.createRadialGradient(360, 540, 20, 360, 540, 860)
  glow.addColorStop(0, accent)
  glow.addColorStop(0.55, '#192a37')
  glow.addColorStop(1, '#0b1320')
  c.fillStyle = glow
  c.fillRect(0, 0, 720, 1280)
  for (let i = 0; i < 92; i++) {
    c.fillStyle = i % 5 ? '#d6cfaa75' : '#ffe0a9'
    c.fillRect((i * 137 + 3) % 720, (i * i * 13 + 7 * i) % 1280, i % 5 ? 1 : 3, 2)
  }
  c.strokeStyle = '#d5bd8e80'
  c.strokeRect(22, 52, 676, 1176)
}
async function scenePainter(scene: Scene, quiet: boolean) {
  if (scene.kind === 'legend') return highlightPainter(scene.clip)
  if (scene.kind === 'keeper') {
    const id = bosses.indexOf(scene.r.boss!), tint = sealColors[id], sign = keeperSeals[id]
    const seal = tr('sealKeeper'), name = txt(bossText[id]), reward = '+' + fmt(scene.r.reward)
    const [figure] = await Promise.all([
      plate(keeperArt(id, 372), 372),
      loadGameFont(700, seal + name + sign),
      loadGameFont(900, reward),
    ])
    return (c: Brush, p: number) => {
      field(c, '#49414c')
      lettering(c, seal, 360, 247, 64)
      const split = ease((p - 0.27) / 0.54)
      dial(c, 360, 578, 205 - split * 67, p * 0.36, tint)
      // Radial facets of the actual portrait separate around the keeper's seal.
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9,
          b = ((i + 1) * tau) / 9,
          mid = (a + b) / 2
        c.save()
        c.translate(360 + Math.cos(mid) * split * 94, 578 + Math.sin(mid) * split * 91)
        c.rotate(split * (i % 2 ? 0.19 : -0.16))
        c.beginPath()
        c.moveTo(0, 0)
        c.arc(0, 0, 308, a - 0.006, b + 0.006)
        c.closePath()
        c.clip()
        c.globalAlpha = 1 - split * 0.86
        c.drawImage(figure, -186, -186)
        c.restore()
      }
      if (split > 0) {
        c.save()
        c.globalAlpha = split
        lettering(c, sign, 360, 581, 134, tint)
        c.restore()
        sparks(c, 360, 578, split, tint)
      }
      lettering(c, name, 360, 884, 50)
      if (p > 0.69) {
        const fall = ease((p - 0.69) / 0.27)
        for (let i = 0; i < 9; i++) {
          const x = 163 + i * 48,
            y = 721 + fall * (272 + (i % 3) * 20)
          c.fillStyle = gold
          c.beginPath()
          c.ellipse(x, y, 7 + (i % 4), 12, 0.25, 0, tau)
          c.fill()
        }
        lettering(c, reward, 360, 1072, 39, gold, 900)
      }
    }
  }
  if (scene.kind === 'voyage') {
    const from = scene.from,
      to = (from + 1) % 8
    const title = tr('sailing'), departure = regionNames[from][lng], arrival = regionNames[to][lng]
    const [a, b, ship] = await Promise.all([
      view(from), view(to), plate(eventArt(4, 138), 138), loadGameFont(700, title + departure + arrival),
    ])
    return (c: Brush, p: number) => {
      field(c, biomes[to][3])
      lettering(c, title, 360, 223, 39, gold)
      const crossing = ease(p)
      c.drawImage(a, -165 * crossing, 365, 885, 385)
      c.save()
      c.globalAlpha = crossing
      c.drawImage(b, -165 * crossing, 365, 885, 385)
      c.restore()
      c.fillStyle = gold
      c.fillRect(0, 363, 720, 2)
      c.fillRect(0, 750, 720, 2)
      const sx = 120 + 480 * ease(p),
        sy = 666 - 85 * Math.sin(Math.PI * p)
      c.drawImage(ship, sx - 69, sy - 100)
      c.strokeStyle = gold
      c.setLineDash([3, 8])
      c.beginPath()
      c.moveTo(106, 866)
      c.quadraticCurveTo(350, 719, 614, 866)
      c.stroke()
      c.setLineDash([])
      dial(c, 106, 866, 16, 0, gold)
      dial(c, 614, 866, 16, 0, gold)
      lettering(c, departure, 360, 963, 31, '#c4cdc6')
      c.save()
      c.globalAlpha = ease((p - 0.12) / 0.48)
      lettering(c, arrival, 360, 1038 + 20 * (1 - c.globalAlpha), 61)
      c.restore()
    }
  }
  const title = tr('ending'), ending = starTitles[endingTitle][lng]
  const regions = regionNames.map(name => name[lng])
  const [images, home] = await Promise.all([
    Promise.all(regions.map((_, i) => view(i))),
    plate(workshop(alchemists.indexOf(scene.r.hero)).replace('viewBox=', 'width="720" height="556" viewBox='), 720, 556),
    loadGameFont(700, title + regions.join('') + ending),
  ])
  return (c: Brush, p: number) => {
    const step = quiet ? 7 : Math.min(7, Math.floor(p * 10)),
      tint = biomes[step][2]
    field(c, biomes[step][3])
    lettering(c, title, 360, 208, 73)
    c.drawImage(images[step], 0, 318, 720, 326)
    lettering(c, regions[step], 360, 377, 44)
    c.drawImage(home, 71, 564, 578, 446)
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i <= step ? tint : '#51616b'
      c.save()
      c.translate(254 + i * 30, 1040)
      c.rotate(Math.PI / 4)
      c.fillRect(-5, -5, 10, 10)
      c.restore()
    }
    lettering(c, ending, 360, 1121, 42, gold)
  }
}
export async function prepare(scene: Scene, quiet: boolean, synth: Synth) {
  const paint = await scenePainter(scene, quiet)
  const duration = quiet
    ? 400
    : scene.kind === 'ending'
      ? scene.first
        ? 9600
        : 1700
      : scene.kind === 'legend'
        ? 2200
        : scene.kind === 'voyage'
          ? 2000
          : 1550
  return (screen: HTMLElement, done: () => void) => {
    const shell = screen.parentElement!
    const layer = document.createElement('div'),
      canvas = document.createElement('canvas')
    const skip = document.createElement('button')
    skip.textContent = tr('tapSkip')
    skip.onclick = done
    layer.className = 'cinema'
    layer.dataset.scene = scene.kind
    layer.setAttribute('role', 'dialog')
    layer.setAttribute('aria-modal', 'true')
    layer.setAttribute(
      'aria-label',
      tr(
        scene.kind === 'voyage'
          ? 'sailing'
          : scene.kind === 'legend'
            ? 'legendHand'
            : scene.kind === 'keeper'
              ? 'sealKeeper'
              : 'ending',
      ),
    )
    canvas.width = 720
    canvas.height = 1280
    layer.append(canvas, skip)
    shell.append(layer)
    screen.inert = true
    skip.focus({ preventScroll: true })
    const c = canvas.getContext('2d')!,
      start = performance.now()
    const light =
      scene.kind === 'legend' ? palette[elementOf(scene.clip.events[scene.clip.focus].tile)][1] : ''
    let frame = 0,
      beat = -1
    const tick = (now: number) => {
      const p = clamp((now - start) / duration)
      c.clearRect(0, 0, 720, 1280)
      paint(c, quiet ? 0.96 : p)
      if (scene.kind === 'legend') {
        if (!quiet && p > 0.65) {
          const wave = Math.sin(Math.PI * ease((p - 0.65) / 0.35))
          layer.style.backgroundColor = 'color-mix(in srgb, #091321c9, ' + light + ' ' + wave * 52 + '%)'
        }
        const cue = Math.floor(clamp((p - 0.11) / 0.48) * scene.clip.triggers.length)
        if (cue !== beat && p >= 0.11 && cue < scene.clip.triggers.length) {
          beat = cue
          synth.play('relic', cue)
        }
      } else if (scene.kind === 'keeper' && p > 0.69 && beat < 0) {
        beat = 0
        synth.play('coin')
      }
      if (p >= 1) done()
      else frame = requestAnimationFrame(tick)
    }
    if (scene.kind === 'ending') synth.play('win')
    if (scene.kind === 'keeper') synth.play('boss')
    tick(start)
    return () => {
      cancelAnimationFrame(frame)
      layer.remove()
      releaseCanvas(canvas)
      screen.inert = false
    }
  }
}
