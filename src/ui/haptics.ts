import type { Settings } from '../core/profile'

export function pulse(strength: Settings['vibration'], pattern: number | number[]) {
  if (strength === 'off') return
  const weak = (ms: number) => Math.max(1,Math.round(ms * .4))
  // The vibration API controls duration. Keep silent gaps intact in rhythmic cues.
  navigator.vibrate?.(strength === 'strong' ? pattern : Array.isArray(pattern)
    ? pattern.map((ms,i) => i % 2 ? ms : weak(ms)) : weak(pattern))
}
