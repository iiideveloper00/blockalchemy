// Local copperplate artwork. All coordinates belong to the engraved plate, independent of display size.
export const brass = '#efd197',
  ink = '#172432',
  shade = '#283642'
export const path = (d: string, fill = 'none', stroke = 'none', width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
export const group = (transform: string, content: string) => `<g transform="${transform}">${content}</g>`
export const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  stroke = 'none',
  width = 1,
) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
export const svg = (view: string, content: string, size: number, cls = '') =>
  `<svg class="${cls}" aria-hidden="true" width="${size}" height="${size}" viewBox="${view}">${content}</svg>`
export const sparkle = (x: number, y: number, r: number, color = brass) =>
  group(`translate(${x} ${y}) scale(${r})`, path('M0-1 .21-.2 1 0 .21.2 0 1-.21.2-1 0-.21-.2Z', color))
const facets = [
  ['#dffdf1', '#61c9b0', '#215653'],
  ['#d9f8ff', '#72c5dc', '#345777'],
  ['#fff1b2', '#edb761', '#835137'],
  ['#f6e6ff', '#c391d5', '#604576'],
  ['#ffe2c1', '#e98870', '#874b4c'],
  ['#edf1e1', '#a1afa9', '#506367'],
]
export function stone(x: number, y: number, r: number, tint = 0) {
  const [light, mid, dark] = facets[tint]
  return group(
    `translate(${x} ${y}) scale(${r})`,
    path('M0-1 .75-.34 .63.55 0 1-.69.47-.8-.32Z', mid, dark, 0.08) +
      path('M0-1-.36-.22-.8-.32Z M0-1 .75-.34 .3-.2Z', light) +
      path('M-.8-.32-.36-.22 0 1-.69.47Z M.75-.34 .63.55 0 1 .3-.2Z', dark) +
      path('M-.36-.22 0-1 .3-.2 0 .52Z', light) +
      path('M-.36-.22 0 .52 .3-.2', 'none', mid, 0.09),
  )
}
export function dial(x: number, y: number, r: number, tone = brass) {
  const ticks = Array.from({ length: 48 }, (_, i) =>
    group(
      'rotate(' + i * 7.5 + ')',
      path('M0 -' + r + 'v' + (i % 4 ? 1.7 : 4), 'none', tone, i % 4 ? 0.55 : 1),
    ),
  ).join('')
  return group(
    `translate(${x} ${y})`,
    oval(0, 0, r + 3, r + 3, 'none', tone, 0.65) + oval(0, 0, r - 6, r - 6, 'none', tone, 0.4) + ticks,
  )
}
export const enamelDefs = `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>
 <linearGradient id="etched-gold" x2=".9" y2="1"><stop stop-color="#fff1bb"/><stop offset=".24" stop-color="#c9a268"/><stop offset=".45" stop-color="#85604c"/><stop offset=".66" stop-color="#f7d599"/><stop offset="1" stop-color="#735448"/></linearGradient>
 <linearGradient id="etched-glass" x2=".82" y2="1"><stop stop-color="#dcfff0"/><stop offset=".3" stop-color="#78c6ae"/><stop offset=".58" stop-color="#39867f"/><stop offset="1" stop-color="#214457"/></linearGradient>
 <linearGradient id="night-window" x2=".2" y2="1"><stop stop-color="#262742"/><stop offset=".48" stop-color="#35475a"/><stop offset="1" stop-color="#708d89"/></linearGradient>
 <radialGradient id="lamp"><stop stop-color="#ffedac" stop-opacity=".75"/><stop offset=".4" stop-color="#f5b25c" stop-opacity=".23"/><stop offset="1" stop-color="#e9a262" stop-opacity="0"/></radialGradient>
 <pattern id="hatching" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 1 1-1m-1 5 4-4m-1 5 2-2" stroke="#fff1bf" opacity=".22" stroke-width=".65"/></pattern>
 </defs></svg>`
export const metal = 'url(#etched-gold)',
  glass = 'url(#etched-glass)'
