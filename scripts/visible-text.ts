// innerText includes text below scroll folds. Exclude fully clipped elements without changing their geometry.
export function measureVisibleText() {
  const hidden: HTMLElement[] = []
  for (const el of document.querySelectorAll<HTMLElement>('#app *')) {
    if (!(el instanceof HTMLElement)) continue
    const rect = el.getBoundingClientRect()
    if (!rect.height || !rect.width) continue
    const x = Math.min(innerWidth - 1, Math.max(0, rect.x + rect.width / 2))
    const y = Math.min(innerHeight - 1, Math.max(0, rect.y + rect.height / 2))
    if (
      !el.matches('#toast:not(.show)') &&
      document.elementsFromPoint(x, y).some((hit) => el.contains(hit))
    )
      continue
    // An element can have pointer-events:none and still paint text.
    let top = 0,
      bottom = innerHeight,
      left = 0,
      right = innerWidth
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (getComputedStyle(p).overflow === 'visible') continue
      const clip = p.getBoundingClientRect()
      top = Math.max(top, clip.top)
      bottom = Math.min(bottom, clip.bottom)
      left = Math.max(left, clip.left)
      right = Math.min(right, clip.right)
    }
    if (
      rect.bottom <= top ||
      rect.top >= bottom ||
      rect.left >= right ||
      rect.right <= left ||
      el.matches('#toast:not(.show)')
    )
      hidden.push(el)
  }
  for (const el of hidden) el.classList.add('qa-outside')
  const style = document.createElement('style')
  style.textContent = '.qa-outside {visibility:hidden!important}'
  document.head.append(style)
  const value = document.body.innerText
  style.remove()
  for (const el of hidden) el.classList.remove('qa-outside')
  return { value, count: Array.from(value.replace(/[\p{N}\s]/gu, '')).length }
}
