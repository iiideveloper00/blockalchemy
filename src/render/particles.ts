import { isClear } from '../core/game'
import type { Gem, Result } from '../core/model'
import { palette } from './art'

type Spark = {
  x: number
  y: number
  dx: number
  dy: number
  color: string
  delay: number
  size: number
  angle: number
}
const pool: Spark[] = Array.from({ length: 196 }, () => ({
  x: 0,
  y: 0,
  dx: 0,
  dy: 0,
  color: '',
  delay: 0,
  size: 0,
  angle: 0,
}))
const clamp = (n: number) => Math.min(1, Math.max(0, n))

// One transparent surface spans the board, move counter and wallet so flights arrive at the actual HUD.
export function particles(view: HTMLElement, gems: (Gem | null)[], res: Result, win: boolean, bonus: number) {
  const layer = document.createElement('canvas')
  layer.className = 'particle-layer'
  layer.setAttribute('aria-hidden', 'true')
  view.append(layer)
  const box = layer.getBoundingClientRect(),
    board = view.querySelector('#board')!.getBoundingClientRect()
  const cell = board.width / 8,
    bx = board.left - box.left,
    by = board.top - box.top
  const cx = bx + 4 * cell,
    cy = by + 4 * cell
  const target = (selector: string) => {
    const r = (view.querySelector(selector) ?? view.querySelector('#score'))!.getBoundingClientRect()
    return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 }
  }
  const score = target('#score'),
    wallet = target('#wallet'),
    moves = target('#steps b')
  const dpr = Math.min(2, devicePixelRatio || 1)
  layer.width = Math.round(box.width * dpr)
  layer.height = Math.round(box.height * dpr)
  const c = layer.getContext('2d')!
  c.scale(dpr, dpr)
  const cleared = isClear(res)
  const cells = cleared ? res.removed : res.drop
  const count = Math.min(cleared ? 5 : 4, Math.floor(pool.length / cells.length))
  let used = 0
  for (const i of cells) {
    for (let j = 0; j < count; j++) {
      const p = pool[used++],
        angle = i * 3.17 + j * 2.4
      p.x = bx + ((i % 8) + 0.5) * cell
      p.y = by + ((i >> 3) + 0.5) * cell
      p.angle = angle
      p.dx = Math.cos(angle) * cell * (0.48 + 0.18 * j)
      p.dy = Math.sin(angle) * cell * 0.8 - cell * 0.45
      p.color = palette[gems[i]?.element ?? 0][j % 2]
      p.delay = cleared ? 0.14 + (i % 8) * 0.011 + j * 0.013 : j * 0.025
      p.size = cell * (0.052 + (j % 3) * 0.026)
    }
  }
  function coin(x: number, y: number, size: number, spin: number) {
    c.save()
    c.translate(x, y)
    c.scale(0.35 + Math.abs(Math.cos(spin)) * 0.65, 1)
    c.beginPath()
    c.arc(0, 0, size, 0, Math.PI * 2)
    c.fillStyle = '#d39a43'
    c.fill()
    c.strokeStyle = '#fff0b5'
    c.lineWidth = 1.3
    c.stroke()
    c.fillStyle = '#fff0b5'
    c.fillRect(-size * 0.16, -size * 0.52, size * 0.32, size * 1.04)
    c.restore()
  }
  return (frac: number, elapsed: number) => {
    c.clearRect(0, 0, box.width, box.height)
    for (let k = 0; k < used; k++) {
      const p = pool[k],
        t = (frac - p.delay) / (cleared ? 0.58 : 0.88)
      if (t < 0 || t > 1) continue
      const flight = cleared ? t ** 2.1 : 0,
        spread = Math.sin(t * Math.PI * 0.8)
      const x = p.x + p.dx * spread + (score.x - p.x) * flight
      const y = p.y + p.dy * spread + (score.y - p.y) * flight
      c.save()
      c.translate(x, y)
      c.rotate(p.angle + t * 3)
      c.globalAlpha = cleared ? Math.min(1, (1 - t) * 7) : 1 - t
      c.fillStyle = p.color
      c.beginPath()
      c.moveTo(0, -p.size * 1.7)
      c.lineTo(p.size, 0)
      c.lineTo(0, p.size * 1.7)
      c.lineTo(-p.size, 0)
      c.fill()
      c.restore()
    }
    if (res.perfect && frac > 0.38 && frac < 0.93) {
      const t = (frac - 0.38) / 0.55
      c.save()
      c.translate(cx, cy)
      c.rotate(t * 0.32)
      c.strokeStyle = 'rgba(170,255,224,' + Math.sin(Math.PI * t) * 0.78 + ')'
      const radius = cell * (1.3 + 1.8 * t)
      for (const ratio of [0.92, 1]) {
        c.beginPath()
        c.arc(0, 0, radius * ratio, 0, Math.PI * 2)
        c.stroke()
      }
      for (let j = 0; j < 24; j++) {
        c.rotate(Math.PI / 12)
        c.beginPath()
        c.moveTo(0, radius)
        c.lineTo(0, radius + (j % 3 ? 2 : 6))
        c.stroke()
      }
      c.restore()
    }
    if (!win || elapsed < 610) return
    for (let j = 0; j < 24; j++) {
      const t = (elapsed - 610 - (j % 5) * 18) / 560
      if (t <= 0 || t >= 1) continue
      const x = cx + Math.sin(j * 7.7) * cell * 4 * t
      const y = cy + cell - cell * (4 + (j % 4)) * t + cell * 6 * t * t
      c.globalAlpha = clamp((1 - t) * 4)
      coin(x, y, 3.5 + (j % 3), t * 8 + j)
    }
    c.globalAlpha = 1
    for (let j = 0; j < bonus; j++) {
      const t = (elapsed - 670 - j * 66) / 220
      if (t < 0 || t > 1) continue
      coin(
        moves.x + (wallet.x - moves.x) * t,
        moves.y + (wallet.y - moves.y) * t - 24 * Math.sin(t * Math.PI),
        6,
        t * 6,
      )
    }
  }
}
