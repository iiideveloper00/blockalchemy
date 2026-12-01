import type { Offer } from '../core/model'
import { offerArt } from './illustrations'
import { fmt } from './views'

const reducedMotion = (view: HTMLElement) =>
  !!view.closest('[data-reduced-motion]') || matchMedia('(prefers-reduced-motion: reduce)').matches

export function countRewards(view: HTMLElement, speed: number) {
  if (reducedMotion(view)) return
  for (const el of view.querySelectorAll<HTMLElement>('[data-balance]')) {
    const total = Number(el.dataset.balance),
      gain = Number(el.dataset.gain)
    const start = performance.now(),
      duration = 700 / speed
    const source = el.parentElement!.querySelector<SVGElement>('svg')!
    const a = source.getBoundingClientRect(),
      b = el.getBoundingClientRect()
    for (let i = 0; i < Math.min(5, gain); i++) {
      const chip = source.cloneNode(true) as SVGElement
      chip.classList.add('reward-flight')
      chip.style.left = a.x + 'px'
      chip.style.top = a.y + 'px'
      document.body.append(chip)
      const dx = b.x - a.x,
        dy = b.y - a.y
      const flight = chip.animate(
        [
          { opacity: 0 },
          { transform: 'translate(' + dx * 0.4 + 'px,-18px) scale(.85)', opacity: 1 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0 },
        ],
        { delay: (i * 55) / speed, duration: 380 / speed, fill: 'both' },
      )
      flight.onfinish = () => chip.remove()
    }
    const tick = (time: number) => {
      if (!el.isConnected) return
      const f = Math.min(1, Math.max(0, time - start) / duration)
      el.textContent = fmt(total - gain + Math.round(f * gain))
      if (f < 1) requestAnimationFrame(tick)
    }
    tick(start)
  }
}
export function animatePurchase(view: HTMLElement, source: DOMRect, o: Offer, lastSlot: number) {
  const dest = view.querySelector<HTMLElement>(
    o.kind === 'relic' ? '.held [data-act="relic"][data-n="' + lastSlot + '"]' : '.bag-target',
  )
  if (!dest || reducedMotion(view)) return
  const target = dest.getBoundingClientRect()
  const flying = document.createElement('div')
  flying.className = 'bought-flight'
  flying.setAttribute('aria-hidden', 'true')
  flying.innerHTML = offerArt(o, 52)
  flying.style.left = source.x + source.width / 2 - 26 + 'px'
  flying.style.top = source.y + source.height / 2 - 26 + 'px'
  document.body.append(flying)
  const dx = target.x + target.width / 2 - source.x - source.width / 2
  const dy = target.y + target.height / 2 - source.y - source.height / 2
  const flight = flying.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'translate(' + dx * 0.38 + 'px,' + (dy * 0.3 - 28) + 'px) rotate(-9deg)' },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0.4 },
    ],
    { duration: 460, easing: 'ease-in-out' },
  )
  flight.onfinish = () => {
    flying.remove()
    dest.classList.add('received')
  }
}

export function pulsePotion(view: HTMLElement, index: number, speed: number) {
  const slot = view.querySelector<HTMLElement>('.potions [data-n="' + index + '"]')
  const art = slot?.querySelector('svg')
  if (!slot || !art || reducedMotion(view)) return
  const box = slot.getBoundingClientRect(),
    chip = document.createElement('span')
  chip.className = 'potion-pulse'
  Object.assign(chip.style, {
    left: box.left + 'px',
    top: box.top + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
  })
  chip.setAttribute('aria-hidden', 'true')
  chip.append(art.cloneNode(true))
  document.body.append(chip)
  chip.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'translateY(-6px) scale(1.18)', offset: 0.35 },
      { transform: 'translateY(-2px) scale(.9)', opacity: 0 },
    ],
    { duration: 320 / speed },
  ).onfinish = () => chip.remove()
}
