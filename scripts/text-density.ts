/** Count painted DOM words and CJK characters inside the viewport and scroll clips. */
export function measureTextDensity() {
  const root = document.querySelector<HTMLElement>('[role="dialog"]') ?? document.querySelector<HTMLElement>('#screen')!
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const segments: { text: string; count: number }[] = []
  const range = new Range()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!
    if (el.closest('style,script') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const value = node.textContent!
    let left = 0, right = innerWidth, top = 0, bottom = innerHeight
    for (let parent: HTMLElement | null = el; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent)
      const rect = parent.getBoundingClientRect()
      if (style.overflowX !== 'visible') {
        left = Math.max(left, rect.left)
        right = Math.min(right, rect.right)
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, rect.top)
        bottom = Math.min(bottom, rect.bottom)
      }
    }
    let count = 0
    for (const match of value.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[A-Za-z]+(?:['’][A-Za-z]+)*/gu)) {
      // Abbreviations in the countdown are unit symbols, including localized ones.
      if (el.closest('time[data-end]') && /^[dhm天時分]$/u.test(match[0]) && /\d/.test(value[match.index - 1] ?? '')) continue
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      if ([...range.getClientRects()].some(r => r.width > 0 && r.height > 0 && r.right > left && r.left < right && r.bottom > top && r.top < bottom)) count++
    }
    if (count) segments.push({ text: value.trim(), count })
  }
  return { count: segments.reduce((sum, segment) => sum + segment.count, 0), longest: segments.sort((a,b) => b.count - a.count).slice(0,3) }
}
