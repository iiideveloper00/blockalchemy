import { afterEach, expect, it, vi } from 'vitest'
import { Synth } from '../src/audio/synth'
import { encode, fresh, migrate } from '../src/core/profile'

it('keeps the HUD guide and motion preference across reloads and accepts existing v4 profiles', () => {
  const old = fresh()
  const raw = JSON.parse(encode(old))
  delete raw.profile.settings.reducedMotion
  const restored = migrate(JSON.stringify(raw))
  expect(restored.profile.settings.reducedMotion).toBe(false)
  restored.profile.tips.push('hud')
  restored.profile.settings.reducedMotion = true
  const saved = migrate(encode(restored))
  expect(saved.profile.tips).toContain('hud')
  expect(saved.profile.settings.reducedMotion).toBe(true)
})

// Capture the oscillator score at the output boundary without an audio device.
function listen(region: number, boss: boolean, combo: number) {
  vi.useFakeTimers()
  const notes: string[] = []
  class Context {
    state = 'running'
    currentTime = 0
    resume = async () => {}
    suspend = async () => {}
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
      }
    }
    createOscillator() {
      let hz = 0
      return {
        type: 'sine',
        frequency: {
          setValueAtTime(value: number) {
            hz = value
          },
          exponentialRampToValueAtTime() {},
        },
        connect(output: GainNode) {
          return output
        },
        disconnect() {},
        stop() {},
        start() {
          notes.push(this.type + ' ' + hz.toFixed(2))
        },
      }
    }
  }
  vi.stubGlobal('AudioContext', Context)
  const synth = new Synth()
  synth.scene(region, boss)
  synth.combo = combo
  synth.unlock()
  vi.advanceTimersByTime(3100)
  synth.pause()
  const count = notes.length
  vi.advanceTimersByTime(3100)
  expect(notes).toHaveLength(count)
  return notes
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('plays distinct scores for eight regions, the workshop and the keepers', () => {
  const phrases = Array.from({ length: 8 }, (_, i) => listen(i, false, 0))
  phrases.push(listen(-1, false, 0), listen(0, true, 0))
  expect(new Set(phrases.map((notes) => notes.join('|'))).size).toBe(10)
  expect(listen(7, true, 0)).toEqual(phrases[9])
  expect(listen(8, false, 0)).toEqual(phrases[0])
})
it('adds percussion, harmony and offbeats at the three combo thresholds', () => {
  const counts = [0, 2, 4, 6].map((combo) => listen(2, false, combo).length)
  expect(counts[1]).toBeGreaterThan(counts[0])
  expect(counts[2]).toBeGreaterThan(counts[1])
  expect(counts[3]).toBeGreaterThan(counts[2])
})
