import { markerFor } from '../ui/eventCatalog'
import { active, legal } from '../core/game'
import { growthMark } from './heroEffects'
import { boardWidth, growthAt } from '../core/model'
import { boardColors, boardPath, finishPath } from './finishes'
import type { Gem, Result, Run, Tile } from '../core/model'
import { forceMarks, contrastBoard } from './palette'
import { glyphs, palette } from './art'
import { releaseCanvas } from './canvas'
import { gameFont, loadGameFont } from './gameFont'

// Emblems use local cell coordinates and are rasterized with the resting board.
const seal = new Path2D('M.5 .22 .74 .5 .5 .78 .26 .5Z M.39 .5 .5 .36 .61 .5 .5 .64Z M.18 .5h.08m.48 0h.08')
const petrify = new Path2D(
  'M-.26 -.12 0 -.23 .26 -.12 .19 .14 0 .25 -.19 .14Z M-.14 -.03l.09 .06m.1 0 .09-.06M-.06 .13l.06-.04 .06 .04',
)
const bevelLight = new Path2D('M-.39-.35-.32-.41 .33-.41 .2-.25-.21-.25Z M-.42-.29-.27-.19-.27 .15-.37 .32Z')
const bevelShade = new Path2D('M.26-.18 .4-.31 .4 .29 .26 .17Z M-.34 .37-.2 .24 .22 .24 .35 .38Z')
const shine = new Path2D('M-.32-.3-.22-.33 .02-.33 M.28 .32l.06-.05')
const cap = (n: number) => Math.max(0, Math.min(1, n))
export class Board {
  private marker?: { body: Path2D; shine: Path2D; light: string; mid: string; shade: string }
  private grain: Path2D
  private inlay: Path2D
  private ro: ResizeObserver
  private raf = 0
  private ctx: CanvasRenderingContext2D
  private ghost: { t: Tile; res: Result } | null = null
  private flash: { res: Result; start: number; duration: number; gems: (Gem | null)[]; fade: boolean } | null = null
  private anchors: number[] = []
  private cssSize = 0
  private base = document.createElement('canvas')
  private baseReady = false
  private disposed = false
  select(t?: Tile) {
    this.baseReady = false
    const width = boardWidth(this.r)
    this.anchors = t ? this.r.board.flatMap((_, i) => (legal(this.r, t, i % width, Math.floor(i / width)) ? [i] : [])) : []
    this.draw()
  }
  constructor(
    public el: HTMLCanvasElement,
    private r: Run,
    private theme: number,
    private marks: boolean,
    private hint: readonly number[] = [],
    private material = 0,
  ) {
    const marker = markerFor(r.festival?.id)
    if (marker) this.marker = { ...marker, body: new Path2D(marker.path), shine: new Path2D(marker.shine) }
    this.grain = new Path2D(finishPath(material))
    this.inlay = new Path2D(boardPath(theme))
    this.ctx = el.getContext('2d')!
    this.ro = new ResizeObserver(() => this.draw())
    this.ro.observe(el)
    this.draw()
    if (this.marks || forceMarks || contrastBoard) {
      void loadGameFont(700, glyphs.join('')).then(() => {
        this.baseReady = false
        this.draw()
      })
    }
  }
  destroy() {
    this.disposed = true
    this.ro.disconnect()
    cancelAnimationFrame(this.raf)
    releaseCanvas(this.base)
    releaseCanvas(this.el)
  }
  preview(t?: Tile, res?: Result) {
    this.ghost = t && res ? { t, res } : null
    this.draw()
  }
  effect(res: Result, before: (Gem | null)[], duration: number, fade = false) {
    this.baseReady = false
    this.flash = { res, start: performance.now(), duration, gems: before, fade }
    this.anchors = []
    this.hint = []
    this.draw()
  }
  draw = () => {
    if (this.disposed) return
    cancelAnimationFrame(this.raf)
    const width = boardWidth(this.r)
    const canvas = this.el,
      box = canvas.getBoundingClientRect()
    if (!box.width) return
    if (this.cssSize !== box.width) {
      this.cssSize = box.width
      canvas.closest<HTMLElement>('.view')?.style.setProperty('--tray-unit', (box.width * 0.63) / width + 'px')
    }
    const px = Math.round(box.width * Math.min(2, window.devicePixelRatio || 1))
    if (canvas.width !== px || canvas.height !== px) {
      this.baseReady = false
      canvas.width = px
      canvas.height = px
    }
    const c = this.ctx,
      d = px / width
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, width, width)
    const theme = contrastBoard ? ['#070b13','#101926','#798998'] : boardColors(this.theme)
    c.fillStyle = theme[0]
    c.fillRect(0, 0, width, width)
    const motion = !canvas.closest('[data-reduced-motion]') && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const f = this.flash,
      frac = f ? cap((performance.now() - f.start) / f.duration) : 1
    const gem = (i: number, element: number, a = 1, scale = 1, fall = 0, marked = false) => {
      const x = (i % width) + 0.5,
        y = Math.floor(i / width) + 0.5 + fall,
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
      c.fillStyle = '#ffffff53'
      c.fill(bevelLight)
      c.fillStyle = '#0f263c51'
      c.fill(bevelShade)
      c.strokeStyle = '#f3fff1bf'
      c.lineWidth = .018
      c.stroke(shine)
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
      if (element !== 4 && this.material) {
        c.save()
        c.translate(-.43, -.43)
        c.scale(.0086, .0086)
        c.strokeStyle = '#23303a88'
        c.lineWidth = 6
        c.stroke(this.grain)
        c.strokeStyle = '#fff9dae0'
        c.lineWidth = 2.6
        c.stroke(this.grain)
        c.restore()
      }
      if (marked && this.marker) {
        const m = this.marker
        c.save()
        c.translate(-.5,-.5)
        c.scale(1/18,1/18)
        const wash = c.createRadialGradient(6,5,1,9,9,7)
        wash.addColorStop(0,m.light)
        wash.addColorStop(.65,m.mid)
        wash.addColorStop(1,m.shade)
        c.fillStyle = wash
        c.fill(m.body)
        c.strokeStyle = m.light
        c.lineWidth = 1
        c.stroke(m.shine)
        c.restore()
      }
      if (element === 4 && this.r.boss) {
        c.strokeStyle = '#f2dfb9'
        c.lineWidth = 0.035
        c.stroke(petrify)
      } else if (this.marks || forceMarks) {
        if ((this.material || forceMarks || contrastBoard) && element !== 4 && !marked) {
          c.fillStyle = col[2]
          c.beginPath()
          c.arc(0, 0, .205, 0, 2 * Math.PI)
          c.fill()
        }
        c.font = gameFont(700, .37)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = marked ? col[2] : col[0]
        c.fillText(glyphs[element], 0, 0.015)
      }
      c.restore()
    }
    if (this.baseReady && !f) c.drawImage(this.base, 0, 0, width, width)
    else {
      for (let i = 0; i < this.r.board.length; i++) {
        const x = i % width,
          y = Math.floor(i / width)
        const socket = this.r.sockets?.[i] === '+'
        c.fillStyle = socket ? '#34544f' : active(this.r, i) ? theme[1] : '#11141e'
        c.strokeStyle = theme[2]
        c.lineWidth = 0.018
        c.beginPath()
        c.roundRect(x + 0.038, y + 0.038, 0.924, 0.924, 0.077)
        c.fill()
        c.stroke()
        if (this.theme && !this.r.board[i] && !socket && active(this.r, i)) {
          c.save()
          c.translate(x, y)
          c.scale(.01, .01)
          c.strokeStyle = theme[2]
          c.lineWidth = 2
          c.stroke(this.inlay)
          c.restore()
        }
        if (socket && !this.r.board[i]) {
          c.strokeStyle = '#bfcc9c'
          c.lineWidth = .035
          c.strokeRect(x + .15, y + .15, .7, .7)
        }
        if (!active(this.r, i)) {
          c.save()
          c.translate(x, y)
          c.strokeStyle = '#b79975'
          c.lineWidth = 0.032
          c.stroke(seal)
          c.restore()
        }
        if (this.anchors.includes(i)) {
          c.fillStyle = '#8be6bf15'
          c.fillRect(x + 0.07, y + 0.07, 0.86, 0.86)
          c.fillStyle = '#aae6c885'
          c.beginPath()
          c.arc(x + 0.5, y + 0.5, 0.052, 0, Math.PI * 2)
          c.fill()
        }
        if (this.hint.includes(i)) {
          c.save()
          if (socket) {
            c.fillStyle = '#88ffbd60'
            c.fillRect(x + .06, y + .06, .88, .88)
            c.shadowColor = '#bcffd7'
            c.shadowBlur = d * .09
          }
          c.strokeStyle = '#d9c080'
          c.lineWidth = 0.045
          c.setLineDash([0.11, 0.07])
          c.strokeRect(x + 0.09, y + 0.09, 0.82, 0.82)
          c.restore()
        }
        const cleared = f?.res.removed.includes(i)
        const g = f ? (cleared && !f.fade && frac > 0.25 ? null : (f.gems[i] ?? this.r.board[i])) : this.r.board[i]
        if (g && !(f?.res.falls?.length && (!f.gems[i] || f.res.falls.some(([from]) => from === i)))) {
          const land = f && f.res.drop.includes(i) ? Math.min(1, frac * (f.res.lines.length ? 6 : 2.8)) : 1
          const scale = land < 1 ? 1 - 0.22 * Math.exp(-4 * land) * Math.cos(10 * land) : 1
          gem(i, g.element, cleared && f?.fade ? 1 - frac : 1, scale, 0, g.marked)
        }
      }
      if (f?.res.falls) {
        const travel = cap((frac - .23) / .77) ** 2
        for (const [from, to] of f.res.falls) {
          const g = f.gems[from]
          if (g) gem(from, g.element, 1, 1, ((to - from) / width) * travel)
        }
      }
      if (!f) {
        if (this.base.width !== px || this.base.height !== px) this.base.width = this.base.height = px
        this.base.getContext('2d')!.drawImage(canvas, 0, 0)
        this.baseReady = true
      }
    }
    let growing = false
    if (this.r.hero === 'gardener') {
      const time = Math.floor(performance.now() / 65) * 65
      for (let i = 0; i < this.r.board.length; i++) {
        const cleared = f?.res.removed.includes(i)
        if (cleared && !f?.fade && frac > .25) continue
        const g = f?.gems[i] ?? this.r.board[i]
        const stage = growthAt(g, this.r.turn - Number(!!cleared))
        if (!stage) continue
        growing = true
        const x = i % width + .5, y = Math.floor(i / width)
        c.save()
        if (stage === 3) {
          const glow = c.createRadialGradient(x, y + .5, .08, x, y + .5, .5)
          glow.addColorStop(0, '#ffe3bd9c')
          glow.addColorStop(1, '#ffe3bd00')
          c.fillStyle = glow
          c.fillRect(x - .5, y, 1, 1)
        }
        growthMark(c, stage, x, y + [0, .24, .31, .5][stage], [0, .029, .043, .031][stage],
          motion ? .095 * Math.sin(time / 430 + i * .38) : 0)
        c.restore()
      }
    }
    if (this.ghost) {
      const { t, res } = this.ghost
      for (const i of res.drop) gem(i, t.element, 0.68, 1, 0, t.marked)
      c.fillStyle = res.flowers ? '#ffdd7840' :
        'rgba(207,255,214,' + (motion ? 0.3 + 0.14 * Math.sin(performance.now() / 135) : .38) + ')'
      for (const line of res.lines)
        for (const i of line) c.fillRect((i % width) + 0.03, (Math.floor(i / width)) + 0.03, 0.94, 0.94)
      if (res.blast !== undefined) {
        const cx = res.blast % width, cy = Math.floor(res.blast / width)
        const x = Math.max(0, cx - 1), y = Math.max(0, cy - 1)
        const w = Math.min(width, cx + 2) - x, h = Math.min(width, cy + 2) - y
        c.fillStyle = '#f13b444c'
        c.fillRect(x, y, w, h)
        c.strokeStyle = '#301319'
        c.lineWidth = .15
        c.strokeRect(x + .08, y + .08, w - .16, h - .16)
        c.strokeStyle = '#ff605f'
        c.lineWidth = .09
        c.strokeRect(x + .08, y + .08, w - .16, h - .16)
      }
    }
    if (f?.res.blast !== undefined && frac < .45) {
      const x = (f.res.blast % width) + .5, y = Math.floor(f.res.blast / width) + .5
      c.save()
      const radius = motion ? .6 + 4 * frac : 1.55
      const flare = c.createRadialGradient(x, y, 0, x, y, radius)
      flare.addColorStop(0, motion ? '#fff7c9' : '#ffe8aa65')
      flare.addColorStop(.6, '#ffad6370')
      flare.addColorStop(1, '#ed754000')
      c.fillStyle = flare
      c.globalAlpha = motion ? 1 - frac / .45 : 1
      c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
      c.restore()
    }
    if (f && frac < 1) {
      if (frac < 0.29) {
        const progress = frac / 0.29
        for (const line of f.res.lines) {
          const horizontal = line[1] === line[0] + 1
          const x = line[0] % width,
            y = Math.floor(line[0] / width),
            length = line.length
          const head = progress * (length + 4) - 1
          const grad = horizontal
            ? c.createLinearGradient(x, y, x + length, y)
            : c.createLinearGradient(x, y, x, y + length)
          grad.addColorStop(0, '#d5fff63a')
          grad.addColorStop(cap((head - 2.6) / length), '#e0fff979')
          grad.addColorStop(cap(head / length), '#ffffff')
          grad.addColorStop(cap((head + 1.3) / length), '#caffee18')
          grad.addColorStop(1, '#caffee18')
          c.globalAlpha = Math.min(1, (1 - progress) * 5)
          c.fillStyle = grad
          c.fillRect(x, y, horizontal ? length : 1, horizontal ? 1 : length)
        }
        c.globalAlpha = 1
      }
      this.raf = requestAnimationFrame(this.draw)
    } else {
      if (f) this.flash = null
      if (motion && (growing || this.ghost?.res.lines.length)) this.raf = requestAnimationFrame(this.draw)
    }
  }
}
