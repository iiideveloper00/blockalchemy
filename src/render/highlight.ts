import { figure } from './alchemists'
import { growthMark } from './heroEffects'
import { elementOf, growthOf, type Highlight } from '../core/replay'
import { relicText } from '../i18n/catalog'
import { fmt, tr, txt } from '../ui/common'
import { enamelDefs } from './engraving'
import { plateDefs, relicArt } from './portraits'
import { palette, glyphs } from './palette'
import { gameFont, loadGameFont } from './gameFont'

export type Brush = CanvasRenderingContext2D
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const tau = Math.PI * 2
export const gold = '#edcc89'
export const ivory = '#fff2cf'
export const ease = (t: number) => {
  const p = clamp(t)
  return p * p * (3 - 2 * p)
}

export async function plate(body: string, w: number, h = w) {
  const image = new Image()
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '">' +
    enamelDefs +
    plateDefs +
    body +
    '</svg>'
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  return image
}
export function lettering(
  c: Brush,
  label: string,
  x: number,
  y: number,
  size: number,
  color = ivory,
  weight: 500 | 700 | 900 = 700,
  max = 640,
) {
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.font = gameFont(weight, size)
  c.fillText(label, x, y, max)
  c.restore()
}
export function dial(c: Brush, x: number, y: number, r: number, spin: number, tint: string) {
  c.save()
  c.translate(x, y)
  c.rotate(spin)
  c.strokeStyle = tint
  c.lineWidth = 1.5
  for (const radius of [r - 9, r, r + 14]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, tau)
    c.stroke()
  }
  c.beginPath()
  for (let i = 0; i < 72; i++) {
    const a = (i * tau) / 72,
      dx = Math.cos(a),
      dy = Math.sin(a)
    const tip = r + (i % 6 ? 4 : 12)
    c.moveTo(dx * r, dy * r)
    c.lineTo(tip * dx, tip * dy)
  }
  c.stroke()
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    c.fillStyle = i % 2 ? tint : gold
    c.beginPath()
    c.moveTo(0, -r - 22)
    c.lineTo(5, -r - 12)
    c.lineTo(0, -r - 4)
    c.lineTo(-5, -r - 12)
    c.fill()
  }
  c.restore()
}
export function sparks(c: Brush, x: number, y: number, progress: number, tint: string, count = 54) {
  c.save()
  c.translate(x, y)
  c.globalAlpha *= Math.sin(Math.PI * clamp(progress)) ** 0.55
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996,
      d = 50 + progress * (270 + ((i * 139) % 530))
    c.save()
    c.rotate(a)
    c.fillStyle = i % 3 === 0 ? ivory : tint
    c.beginPath()
    c.moveTo(d, 0)
    c.lineTo(d - 18 - (i % 8) * 5, -3)
    c.lineTo(d - 43 - (i % 4) * 12, 0)
    c.lineTo(d - 16, 3)
    c.fill()
    c.restore()
  }
  c.restore()
}
export async function highlightPainter(clip: Highlight) {
  const event = clip.events[clip.focus],
    e = elementOf(event.tile),
    tint = event.blast === undefined ? palette[e][0] : '#ffb47f'
  const title = tr('legendHand')
  const names = clip.triggers.map(id => txt(relicText[id]))
  const formula = fmt(clip.chips) + '  ×  ' + fmt(clip.mult)
  const flowers = event.removed.some(i => growthOf(event.before.charCodeAt(i) - 48) === 3)
  const [relics, portrait] = await Promise.all([
    Promise.all(clip.triggers.map(id => plate(relicArt(id, 256), 256))),
    clip.hero === undefined ? undefined : plate(figure(clip.hero, 168, 'cheer'), 168),
    loadGameFont(700, title + names.join('') + glyphs[e]),
    loadGameFont(900, formula + '+0123456789,'),
  ])
  return (c: Brush, p: number) => {
    c.save()
    const glow = c.createRadialGradient(360, 574, 12, 360, 574, 650)
    glow.addColorStop(0, palette[e][2] + 'ed')
    glow.addColorStop(0.4, '#122330cf')
    glow.addColorStop(1, '#070f1dc2')
    c.fillStyle = glow
    c.fillRect(0, 0, 720, 1280)
    c.strokeStyle = '#d2bc8c72'
    c.strokeRect(22, 52, 676, 1176)
    const burst = ease((p - 0.65) / 0.35)
    if (burst > 0 && burst < 1) {
      // One expanding wash of elemental light, with long translucent rays behind the engraved dial.
      c.save()
      c.globalAlpha *= Math.sin(Math.PI * burst) * 0.68
      const flare = c.createRadialGradient(360, 560, 10, 360, 560, 780)
      flare.addColorStop(0, ivory)
      flare.addColorStop(0.18, tint)
      flare.addColorStop(0.62, palette[e][1] + '88')
      flare.addColorStop(1, palette[e][1] + '00')
      c.fillStyle = flare
      c.fillRect(0, 0, 720, 1280)
      c.translate(360, 560)
      for (let i = 0; i < 18; i++) {
        c.rotate(tau / 18)
        c.fillStyle = i % 2 ? tint + '63' : ivory + '3d'
        const reach = (360 + ((i * 101) % 360)) * (0.55 + burst)
        c.beginPath()
        c.moveTo(64, 0)
        c.lineTo(reach, -5 - (i % 7))
        c.lineTo(reach * 0.8, 7)
        c.fill()
      }
      c.restore()
    }
    dial(c, 360, 560, 184 + burst * 44, p * 0.28, tint)
    dial(c, 360, 560, 146, -p * 0.43, '#c9b78c8a')
    if (portrait) c.drawImage(portrait, 275, 55, 170, 170)
    lettering(c, title, 360, 260, 65)
    c.fillStyle = gold
    c.fillRect(309, 324, 102, 2)
    const beat = clamp((p - 0.11) / 0.48) * relics.length
    if (relics.length && p >= 0.11 && p < 0.66) {
      const i = Math.min(relics.length - 1, Math.floor(beat))
      const side = 168 + 75 * ease((beat - i) * 2.8)
      c.drawImage(relics[i], 360 - side / 2, 550 - side / 2, side, side)
      lettering(c, names[i], 360, 777, 31, tint)
    } else {
      c.save()
      c.translate(360, 560)
      const radius = 106 + 18 * burst
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8 - Math.PI / 2,
          b = a + tau / 8
        c.fillStyle = palette[e][i % 3] + (i % 2 ? 'bf' : '93')
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(radius * Math.cos(a), radius * Math.sin(a))
        c.lineTo(radius * Math.cos(b), radius * Math.sin(b))
        c.closePath()
        c.fill()
        c.lineWidth = 1
        c.strokeStyle = tint
        c.stroke()
      }
      c.fillStyle = palette[e][2]
      c.beginPath()
      c.arc(0, 0, 62, 0, tau)
      c.fill()
      if (flowers) growthMark(c, 3, 0, 3, 7)
      else if (event.blast !== undefined) sparks(c, 0, 0, Math.max(.15, burst), tint, 24)
      else lettering(c, glyphs[e], 0, 0, 80)
      c.restore()
    }
    sparks(c, 360, 560, clamp((p - 0.62) / 0.4), tint)
    const count = Math.round(event.score * (1 - (1 - clamp((p - 0.27) / 0.53)) ** 2))
    lettering(c, '+' + fmt(count), 360, 902, 104 + 10 * burst, ivory, 900)
    lettering(c, formula, 360, 1005, 35, gold, 900)
    c.restore()
  }
}
