type Cue = 'place' | 'clear' | 'relic' | 'coin' | 'boss' | 'win' | 'lose' | 'tap' | 'rest'
export class Synth {
  private ctx?: AudioContext
  private timer?: ReturnType<typeof setInterval>
  private beat = 0
  game = false
  music = 0.22
  sound = 0.65
  unlock() {
    try {
      this.ctx ??= new AudioContext()
      void this.ctx.resume().catch(() => {})
      if (!this.timer) this.timer = setInterval(() => this.tick(), 430)
    } catch {
      /* Audio is optional on silent devices. */
    }
  }
  pause() {
    clearInterval(this.timer)
    this.timer = undefined
    if (this.ctx) void this.ctx.suspend().catch(() => {})
  }
  private note(f: number, d: number, g: number, w: OscillatorType = 'sine', delay = 0, slide = 0) {
    const c = this.ctx
    if (!c || c.state !== 'running' || g <= 0) return
    const t = c.currentTime + delay,
      osc = c.createOscillator(),
      vol = c.createGain()
    osc.type = w
    osc.frequency.setValueAtTime(f, t)
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + d)
    vol.gain.setValueAtTime(0.0001, t)
    vol.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + 0.014)
    vol.gain.exponentialRampToValueAtTime(0.0001, t + d)
    osc.connect(vol).connect(c.destination)
    osc.start(t)
    osc.stop(t + d + 0.01)
    osc.onended = () => {
      osc.disconnect()
      vol.disconnect()
    }
  }
  private tick() {
    const seq = this.game
      ? [0, 7, 12, 10, 3, 7, 14, 7, 0, 5, 10, 7, 3, 5, 12, 5]
      : [0, 7, 12, 16, 14, 7, 4, 7, 0, 9, 12, 16, 19, 14, 7, 4]
    const f = (this.game ? 146.83 : 164.81) * 2 ** (seq[this.beat % 16] / 12)
    this.note(f, 0.74, this.music * 0.105)
    if (this.beat % 4 === 0) this.note(f / 2, 1.25, this.music * 0.07, 'triangle')
    this.beat++
  }
  play(c: Cue, combo = 0) {
    const g = this.sound * 0.21
    switch (c) {
      case 'place':
        this.note(155, 0.13, g, 'sine', 0, 55)
        this.note(640, 0.042, g * 0.16, 'triangle', 0.006, 370)
        break
      case 'rest':
        this.note(230, 0.22, g * 0.48, 'sine', 0.025, 115)
        break
      case 'clear': {
        const k = Math.min(17, Math.max(0, combo - 1)),
          f = 330 * 2 ** (([0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5)) / 12)
        this.note(f, 0.28, g)
        this.note(f * 1.5, 0.4, g * 0.6, 'sine', 0.08)
        break
      }
      case 'relic':
        this.note(660 * 2 ** ([0, 2, 4, 7, 9][combo % 5] / 12), 0.19, g * 0.6, 'triangle')
        break
      case 'coin':
        this.note(850, 0.1, g)
        this.note(1280, 0.22, g, 'sine', 0.07)
        break
      case 'boss':
        this.note(130, 0.65, g, 'triangle', 0, 65)
        break
      case 'win':
        ;[220, 277.18, 329.63, 440, 554.37, 659.25].forEach((v, i) => {
          this.note(v, 0.46, g * 0.75, 'triangle', i * 0.075)
          this.note(v * 2, 0.58, this.music * 0.095, 'sine', 0.04 + i * 0.075)
        })
        break
      case 'lose':
        ;[330, 294, 220, 165].forEach((v, i) => this.note(v, 0.42, g, 'triangle', i * 0.11))
        break
      case 'tap':
        this.note(430, 0.06, g * 0.3)
    }
  }
}
