type Weight = 500 | 700 | 900

const family = '"GenSen Game"'
const heavy = '"GenSen Game Display"'
const fallback = '"Microsoft JhengHei", "PingFang TC", "Segoe UI", sans-serif'

function face(weight: Weight, size: number) {
  return `${weight} ${size}px ${weight === 900 ? heavy : family}`
}

export function gameFont(weight: Weight, size: number) {
  return face(weight, size) + (weight === 900 ? ', ' + family : '') + ', ' + fallback
}

export async function loadGameFont(weight: Weight, text: string) {
  if (!text || !document.fonts) return
  let timeout: number | undefined
  try {
    await Promise.race([
      document.fonts.load(face(weight, 16), text),
      new Promise<void>(resolve => { timeout = window.setTimeout(resolve, 2000) }),
    ])
  } catch {
    // A missing font must never prevent an image or recording from being exported.
  } finally {
    window.clearTimeout(timeout)
  }
}
