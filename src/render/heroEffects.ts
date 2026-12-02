const motifs = [
  '',
  'M-.6 6V.5C-5 1-6-.7-6-4c3-.3 5 1 6 3C.8-4.4 3-6 6-6 6-1.6 3.5 1 1 1v5Z',
  'M-.8 7V3C-7 2-7-4 0-8 7-4 7 2 .8 3v4ZM0 2Q-3-2 0-6 3-2 0 2Z',
  'M0-4C-8-15 8-15 0-4 12-12 16 1 4 1 17 5 7 15 2 5 2 18-12 12-4 4-16 8-16-6-4-2-11-11-1-15 0-4Z',
]
const fills = ['', '#bce88f', '#ffd6a2', '#ffc4d0']
export const growthSvg = (stage: number, x: number, y: number, scale = 1) => stage
  ? `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${motifs[stage]}" fill="${fills[stage]}" stroke="#375642" stroke-width=".8" stroke-linejoin="round"/>${stage === 3 ? '<circle cy="-1" r="1.8" fill="#fff0a6"/>' : ''}</g>`
  : ''
const paths: Path2D[] = []
export function growthMark(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, stage: number, x: number, y: number, scale: number, angle = 0) {
  if (!stage) return
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)
  const shape = paths[stage] ??= new Path2D(motifs[stage])
  c.fillStyle = fills[stage]
  c.fill(shape)
  c.strokeStyle = '#375642'
  c.lineWidth = .8
  c.lineJoin = 'round'
  c.stroke(shape)
  if (stage === 3) {
    c.fillStyle = '#fff0a6'
    c.beginPath()
    c.arc(0, -1, 1.8, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}
export const blastSvg = (x: number, y: number, scale = 1) =>
  `<path transform="translate(${x} ${y}) scale(${scale})" d="M0-13 3-4 10-8 6-1 13 2 5 4 7 11 1 7-4 13-4 6-11 8-7 2-13-3-5-3-6-10-2-6Z" fill="#ffe09a" stroke="#ac5347" stroke-width="1.15" stroke-linejoin="round"/>`
export const chargeSvg = (size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 9q0-6 5-5" fill="none" stroke="#ffc678" stroke-width="2"/><path d="M20 1v6m-3-3h6" stroke="#fff0a6" stroke-width="1.6"/><rect x="3" y="8" width="15" height="13" rx="3" fill="#a83437" stroke="#ffd7a3" stroke-width="1.4"/><path d="m4 17 9-8m-5 12 9-8" stroke="#ffcf84" stroke-width="2"/></svg>`
