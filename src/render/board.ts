import { active } from '../core/game'
import type { Gem, Result, Run, Tile } from '../core/model'
import { glyphs, palette } from './art'
const themes = [
  ['#131d2a', '#202d39', '#31434c'],
  ['#102621', '#19372e', '#305347'],
  ['#251c32', '#342741', '#50394f'],
]
const cap = (n: number) => Math.max(0, Math.min(1, n))
export class Board {
  private ro: ResizeObserver
  private raf = 0
  private ctx: CanvasRenderingContext2D
  private ghost: { t: Tile; res: Result } | null = null
  hint: number[] = []
  private flash: { res: Result; start: number; duration: number; gems: (Gem | null)[] } | null = null
  private pool = Array.from({ length: 90 }, () => ({ x: 0, y: 0, dx: 0, dy: 0, color: '', on: false }))
  constructor(
    public el: HTMLCanvasElement,
    private r: Run,
    private theme: number,
    private marks: boolean,
  ) {
    this.ctx = el.getContext('2d')!
    this.ro = new ResizeObserver(() => this.draw())
    this.ro.observe(el)
    this.draw()
  }
  destroy() {
    this.ro.disconnect()
    cancelAnimationFrame(this.raf)
  }
  preview(t?: Tile, res?: Result) {
    this.ghost = t && res ? { t, res } : null
    this.draw()
  }
  effect(res: Result, before: (Gem | null)[], duration: number) {
    this.flash = { res, start: performance.now(), duration, gems: before }
    let k = 0
    for (const i of res.removed)
      for (let j = 0; j < 3 && k < this.pool.length; j++) {
        const p = this.pool[k++]
        p.x = (i % 8) + 0.5
        p.y = (i >> 3) + 0.5
        p.dx = Math.sin(i * 17 + j * 6.8) * 1.3
        p.dy = -1 - Math.cos(i + j * 7) * 1.5
        p.color = palette[before[i]?.element ?? 2][0]
        p.on = true
      }
    this.draw()
  }
  draw = () => {
    cancelAnimationFrame(this.raf)
    const canvas = this.el,
      box = canvas.getBoundingClientRect()
    if (!box.width) return
    const px = Math.round(box.width * Math.min(2, window.devicePixelRatio || 1))
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px
      canvas.height = px
    }
    const c = this.ctx,
      d = px / 8
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, 8, 8)
    const theme = themes[this.theme] ?? themes[0]
    c.fillStyle = theme[0]
    c.fillRect(0, 0, 8, 8)
    const f = this.flash,
      frac = f ? cap((performance.now() - f.start) / f.duration) : 1
    const gem = (i: number, element: number, a = 1, scale = 1) => {
      const x = (i % 8) + 0.5,
        y = (i >> 3) + 0.5,
        col = palette[element]
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      c.globalAlpha = a
      const grad = c.createLinearGradient(-0.3, -0.4, 0.3, 0.45)
      grad.addColorStop(0, col[0])
      grad.addColorStop(0.28, col[1])
      grad.addColorStop(1, col[2])
      c.fillStyle = grad
      c.beginPath()
      c.roundRect(-0.445, -0.445, 0.89, 0.89, 0.11)
      c.fill()
      c.strokeStyle = col[0]
      c.lineWidth = 0.028
      c.stroke()
      c.beginPath()
      c.moveTo(-0.36, -0.37)
      c.lineTo(0.34, -0.37)
      c.lineTo(0.21, -0.23)
      c.lineTo(-0.23, -0.23)
      c.closePath()
      c.fillStyle = '#ffffff39'
      c.fill()
      c.strokeStyle = col[2]
      c.lineWidth = 0.022
      c.strokeRect(-0.23, -0.23, 0.46, 0.46)
      if (this.theme > 0) {
        c.strokeStyle = col[0]
        c.globalAlpha = a * 0.38
        c.beginPath()
        if (this.theme === 1) {
          c.moveTo(-0.36, 0.32)
          c.bezierCurveTo(-0.32, -0.09, 0.15, 0.19, 0.35, -0.31)
          c.moveTo(-0.15, 0.09)
          c.lineTo(-0.25, -0.17)
        } else {
          c.moveTo(0, -0.39)
          c.lineTo(0.32, 0)
          c.lineTo(0, 0.39)
          c.lineTo(-0.32, 0)
          c.closePath()
        }
        c.stroke()
        c.globalAlpha = a
      }
      if (this.marks) {
        c.font = 'bold .37px system-ui'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = col[0]
        c.fillText(glyphs[element], 0, 0.015)
      }
      c.restore()
    }
    for (let i = 0; i < 64; i++) {
      const x = i % 8,
        y = i >> 3
      c.fillStyle = active(this.r, i) ? theme[1] : '#11141e'
      c.strokeStyle = theme[2]
      c.lineWidth = 0.018
      c.beginPath()
      c.roundRect(x + 0.038, y + 0.038, 0.924, 0.924, 0.077)
      c.fill()
      c.stroke()
      if (!active(this.r, i)) {
        c.strokeStyle = '#635c59'
        c.beginPath()
        c.moveTo(x + 0.3, y + 0.7)
        c.lineTo(x + 0.7, y + 0.3)
        c.stroke()
      }
      if (this.hint.includes(i)) {
        c.save()
        c.strokeStyle = '#d9c080'
        c.lineWidth = 0.045
        c.setLineDash([0.11, 0.07])
        c.strokeRect(x + 0.09, y + 0.09, 0.82, 0.82)
        c.restore()
      }
      const g = f && frac < 0.28 && f.res.removed.includes(i) ? f.gems[i] : this.r.board[i]
      if (g)
        gem(i, g.element, 1, f && f.res.drop.includes(i) && frac < 0.24 ? 0.82 + (0.18 * frac) / 0.24 : 1)
    }
    if (this.ghost) {
      const { t, res } = this.ghost
      for (const i of res.drop) gem(i, t.element, 0.68)
      c.fillStyle = '#c9ffce48'
      for (const line of res.lines)
        for (const i of line) c.fillRect((i % 8) + 0.03, (i >> 3) + 0.03, 0.94, 0.94)
    }
    if (f && frac < 1) {
      if (frac < 0.36) {
        c.fillStyle = 'rgba(235,255,230,' + (1 - frac / 0.36) * 0.85 + ')'
        for (const l of f.res.lines) for (const i of l) c.fillRect(i % 8, i >> 3, 1, 1)
      }
      for (const p of this.pool)
        if (p.on) {
          const x = p.x + p.dx * frac + (3.7 - p.x) * frac ** 2,
            y = p.y + p.dy * frac - (p.y + 1) * frac ** 2
          c.globalAlpha = 1 - frac
          c.fillStyle = p.color
          c.fillRect(x, y, 0.075, 0.075)
        }
      c.globalAlpha = 1
      this.raf = requestAnimationFrame(this.draw)
    } else if (f) {
      this.flash = null
      this.pool.forEach((p) => (p.on = false))
    }
  }
}
