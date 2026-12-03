export type Cue = 'place' | 'clear' | 'relic' | 'coin' | 'boss' | 'win' | 'lose' | 'tap' | 'rest' | 'fusion'
type Score = {
  root: number
  pulse: number
  voice: OscillatorType
  phrase: number[]
  bass: number[]
  partial?: [ratio: number, decay: number, gain: number]
}
const scores: Score[] = [
  {
    root: 196,
    pulse: 315,
    voice: 'sine',
    partial: [2, 0.24, 0.2],
    phrase: [0, 7, 12, -1, 9, 7, 2, -1, 4, 7, 14, -1, 12, 9, 7, -1],
    bass: [0, 5],
  },
  {
    root: 174.61,
    pulse: 370,
    voice: 'triangle',
    partial: [1.005, 0.53, 0.19],
    phrase: [0, -1, 3, 7, -1, 10, 7, -1, 5, 2, -1, 7],
    bass: [0, 5],
  },
  {
    root: 164.81,
    pulse: 248,
    voice: 'sine',
    partial: [3, 0.095, 0.16],
    phrase: [0, 4, -1, 7, 11, -1, 9, 7, 4, -1, 6, -1],
    bass: [0, 2],
  },
  {
    root: 146.83,
    pulse: 286,
    voice: 'triangle',
    partial: [1.51, 0.12, 0.22],
    phrase: [0, -1, 1, 7, 3, -1, 7, -1, 10, 7, -1, 3],
    bass: [0, 1],
  },
  {
    root: 220,
    pulse: 330,
    voice: 'sine',
    partial: [2.98, 0.36, 0.17],
    phrase: [2, 9, -1, 14, 11, 6, -1, 9, 4, 11, -1, 16, 13, 9, 6, -1],
    bass: [2, 4],
  },
  {
    root: 246.94,
    pulse: 392,
    voice: 'sine',
    partial: [3.99, 0.64, 0.14],
    phrase: [0, 7, -1, 14, -1, 10, 5, -1, 12, -1, 7, 3],
    bass: [0, 5],
  },
  {
    root: 130.81,
    pulse: 348,
    voice: 'triangle',
    partial: [0.5, 0.38, 0.21],
    phrase: [0, -1, 7, 10, 5, -1, 3, -1, 2, 7, -1, 5],
    bass: [0, 3],
  },
  {
    root: 207.65,
    pulse: 268,
    voice: 'sine',
    partial: [2.01, 0.47, 0.24],
    phrase: [0, 3, 7, 11, -1, 14, 11, -1, 8, 5, 2, -1, 7, 11, 14, -1],
    bass: [0, 8],
  },
  {
    root: 110,
    pulse: 223,
    voice: 'triangle',
    phrase: [0, -1, 0, 1, 7, -1, 3, -1, 0, 6, -1, 1, 10, 7, 3, -1],
    bass: [0, 6],
  },
  {
    root: 164.81,
    pulse: 430,
    voice: 'sine',
    phrase: [0, 7, 12, 16, 14, 7, 4, 7, 0, 9, 12, 16, 19, 14, 7, 4],
    bass: [0, 7],
  },
  { root: 146.83, pulse: 720, voice: 'sine', phrase: [0,-1,7,-1,12,-1,-1,9,4,-1,7,-1,2,-1,-1,-1], bass: [0, 5] },
]
export class Synth {
  private ctx?: AudioContext
  private output?: AudioNode
  private timer?: ReturnType<typeof setTimeout>
  private beat = 0
  private theme = 9
  combo = 0
  private festival?: Score
  scene(region: number, keeper: boolean, festival?: Score) {
    if (festival !== this.festival) this.beat = 0
    this.festival = festival
    const next = region === -2 ? 10 : region < 0 ? 9 : keeper ? 8 : region % 8
    if (this.theme !== next) this.beat = 0
    this.theme = next
  }
  music = 0.22
  sound = 0.65
  unlock() {
    try {
      this.ctx ??= new AudioContext()
      void this.ctx.resume().catch(() => {})
      if (!this.timer) this.tick()
    } catch {
      /* Audio is optional on silent devices. */
    }
  }
  pause() {
    clearTimeout(this.timer)
    this.timer = undefined
    if (this.ctx) void this.ctx.suspend().catch(() => {})
  }
  filmSound() {
    if (!this.sound || this.ctx?.state !== 'running' || !this.ctx.createMediaStreamDestination) return
    const destination = this.ctx.createMediaStreamDestination()
    const voice = new Synth()
    voice.ctx = this.ctx
    voice.output = destination
    voice.music = 0
    voice.sound = this.sound
    return { track: destination.stream.getAudioTracks()[0], play: (cue: Cue, combo: number) => voice.play(cue, combo) }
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
    osc.connect(vol).connect(this.output ?? c.destination)
    osc.start(t)
    osc.stop(t + d + 0.01)
    osc.onended = () => {
      osc.disconnect()
      vol.disconnect()
    }
  }
  private tick() {
    const { root, pulse, voice, phrase, bass, partial } = this.festival ?? scores[this.theme]
    const beat = this.beat % phrase.length
    const pitch = phrase[beat]
    const gain = this.music * (this.theme === 10 ? 0.045 : 0.09)
    if (pitch >= 0) {
      const f = root * 2 ** (pitch / 12)
      this.note(f, pulse * 0.002, gain, voice)
      if (partial) this.note(f * partial[0], partial[1], gain * partial[2], 'sine', 0.012)
      if (this.combo >= 4 && beat % 2 === 0) this.note(f * 1.5, 0.4, gain * 0.38, 'sine', 0.065)
    }
    // The high bell, answering fifth and low pedal enter on separate beats.
    if (this.combo >= 5 && beat % 4 === 1) this.note(root * 4, 0.48, gain * 0.29)
    if (this.combo >= 10 && beat % 4 === 3) this.note(root * 3, 0.56, gain * 0.32, 'triangle')
    if (this.combo >= 15 && beat % 4 === 0) this.note(root * 0.75, 0.95, gain * 0.48)
    const half = phrase.length / 2
    if (beat % half === 0)
      this.note((root / 2) * 2 ** (bass[beat / half] / 12), 1.05, gain * 0.7, 'triangle')
    if ((this.theme === 8 || this.combo >= 2) && beat % 4 === 0)
      this.note(118, 0.14, gain * 0.9, 'sine', 0, 45)
    if (this.combo >= 6 && beat % 2 === 1) this.note(980, 0.055, gain * 0.25, 'triangle', 0, 390)
    this.timer = setTimeout(() => this.tick(), pulse)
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
      case 'fusion':
        this.note(210, .42, g, 'triangle', 0, 370)
        ;[523, 659, 784, 1047].forEach((f, i) => this.note(f, .46, g * .62, 'sine', .35 + i * .07))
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
