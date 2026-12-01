export const checks = ['overflow', 'truncation', 'small', 'gap', 'contrast', 'overlap', 'aria', 'translation'] as const
export type Finding = { kind: typeof checks[number]; where: string; detail: string }

/** Runs in Chromium. The background plate is the same frame with HTML glyphs suppressed. */
export async function inspectLayout(plate: string) {
  const img = new Image()
  img.src = 'data:image/png;base64,' + plate
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const pixels = ctx.getImageData(0, 0, img.width, img.height).data
  const root = document.querySelector<HTMLElement>('[role="dialog"]') || document.querySelector<HTMLElement>('#screen')!
  const issues: Finding[] = []
  const box = (el: Element) => el.getBoundingClientRect()
  const label = (el: HTMLElement) => el.dataset.act || el.id || el.classList[0] || el.tagName.toLowerCase()
  const report = (kind: Finding['kind'], el: HTMLElement, detail: string) => issues.push({ kind, where: label(el), detail })
  const buttons = Array.from(root.querySelectorAll<HTMLElement>('button, input'))
  const styles = new Map<Element, CSSStyleDeclaration>()
  const css = (el: Element) => {
    if (!styles.has(el)) styles.set(el, getComputedStyle(el))
    return styles.get(el)!
  }
  function hidden(el: HTMLElement) {
    return !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }
  function outside(el: HTMLElement, r: DOMRect, own = false) {
    // Scrolling reveals children along that axis. Other clipping ancestors still count.
    let scrollX = false, scrollY = false
    for (let p: HTMLElement | null = own ? el : el.parentElement; p; p = p.parentElement) {
      const b = box(p), s = css(p)
      if (/auto|scroll/.test(s.overflowX)) scrollX = true
      if (/auto|scroll/.test(s.overflowY)) scrollY = true
      if (!scrollX && /clip|hidden/.test(s.overflowX) && (r.left < b.left - 1 || r.right > b.right + 1)) return true
      if (!scrollY && /clip|hidden/.test(s.overflowY) && (r.top < b.top - 2 || r.bottom > b.bottom + 2)) return true
    }
    return (!scrollX && (r.left < -1 || r.right > innerWidth + 1)) || (!scrollY && (r.top < -2 || r.bottom > innerHeight + 2))
  }
  const overlaps = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  for (const [i, el] of buttons.entries()) {
    if (hidden(el)) continue
    const b = box(el)
    const name = el.getAttribute('aria-label') || el.getAttribute('title') || ''
    if (document.documentElement.lang === 'en' && /[\u3400-\u9fff]/u.test(name)) report('translation', el, name)
    if (outside(el, b)) report('overflow', el, 'control')
    if (b.width < 43.95 || b.height < 43.95) report('small', el, Math.round(b.width) + '×' + Math.round(b.height))
    if (el.matches('button') && !el.innerText.trim() && !el.getAttribute('aria-label')?.trim()) report('aria', el, 'icon')
    for (const other of buttons.slice(i + 1)) if (!hidden(other) && overlaps(b, box(other))) report('overlap', el, label(other))
  }
  const doc = document.documentElement
  if (doc.scrollWidth > innerWidth + 1 || doc.scrollHeight > innerHeight + 1) report('overflow', doc, 'page')
  for (const el of root.querySelectorAll<HTMLElement>('main, nav, section, footer, header, canvas, [role="group"]')) {
    if (!hidden(el) && outside(el, box(el))) report('overflow', el, 'region')
  }
  // Unwrap transparent layout wrappers to the first painted item. Device frames, maps,
  // canvases and framed illustrations occupy space even when their central glyph is small.
  function leading(el: HTMLElement): HTMLElement {
    const child = el.firstElementChild as HTMLElement | null
    const st = css(el)
    if (!child || el.matches('button,svg,img,canvas,progress') ||
        st.backgroundImage !== 'none' || st.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
        parseFloat(st.borderTopWidth) > 0 || st.position === 'absolute') return el
    return leading(child)
  }
  const head = root.querySelector<HTMLElement>(':scope > header')
  const body = head?.nextElementSibling as HTMLElement | null
  if (head && body) {
    const gap = Math.round(box(leading(body)).top - box(head).bottom)
    if (gap > 48) report('gap', head, String(gap))
  }
  for (const column of root.querySelectorAll<HTMLElement>('main, section, .sheetbody, .site-body')) {
    if (css(column).flexDirection !== 'column' || css(column).display !== 'flex') continue
    const children = [...column.children].filter((el): el is HTMLElement =>
      el instanceof HTMLElement && !hidden(el) && css(el).position !== 'absolute')
    for (let i = 1; i < children.length; i++) {
      const gap = Math.round(box(children[i]).top - box(children[i-1]).bottom)
      if (gap > 48) report('gap', children[i], String(gap))
    }
  }
  const luminance = (rgb: number[]) => rgb.slice(0,3).map(x => {
    const v = x / 255
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
  }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  const lines: { el: HTMLElement; rect: DOMRect; content: string }[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!, content = node.textContent!.trim()
    if (!content || el.closest('svg,style,textarea') || hidden(el)) continue
    if (document.documentElement.lang === 'en' && /[\u3400-\u9fff]/u.test(content)) report('translation', el, content)
    const range = new Range()
    range.selectNodeContents(node)
    const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1)
    if (rects.some(r => outside(el, r, true))) report('truncation', el, content)
    const st = css(el)
    if ((st.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) ||
        (st.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1))
      report('truncation', el, content)
    const color = st.color.match(/[\d.]+/g)!.map(Number)
    let opacity = color[3] ?? 1
    for (let p: HTMLElement | null = el; p; p = p.parentElement) opacity *= Number(css(p).opacity)
    const required = parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.66 && Number(st.fontWeight) >= 700) ? 3 : 4.5
    let worst = Infinity
    for (const r of rects) {
      lines.push({ el, rect: r, content })
      const y = Math.floor(r.y + r.height / 2)
      for (const fraction of [.2,.5,.8]) {
        const x = Math.floor(r.x + r.width * fraction)
        if (!el.contains(document.elementFromPoint(x,y)) && !document.elementFromPoint(x,y)?.contains(el)) continue
        const pos = 4 * (y * img.width + x), bg = [...pixels.slice(pos,pos + 3)]
        const fg = color.slice(0,3).map((c,i) => c * opacity + bg[i] * (1-opacity))
        const a = luminance(fg), b = luminance(bg)
        worst = Math.min(worst, (Math.max(a,b)+.05)/(Math.min(a,b)+.05))
      }
    }
    if (!el.closest(':disabled') && worst + .01 < required) report('contrast', el, content + ' ' + worst.toFixed(2))
  }
  for (const [i, a] of lines.entries()) for (const b of lines.slice(i+1)) {
    if (a.el !== b.el && !a.el.contains(b.el) && !b.el.contains(a.el) && overlaps(a.rect,b.rect)) report('overlap', a.el, a.content + ' / ' + b.content)
  }
  // A button can obscure a nearby label even when no two button rectangles intersect.
  for (const line of lines) {
    for (const b of buttons) {
      if (b.contains(line.el) || line.el.contains(b) || hidden(b) || !overlaps(line.rect, box(b))) continue
      report('overlap', b, line.content)
    }
  }
  return issues
}
