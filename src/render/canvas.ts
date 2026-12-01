/** Release the pixel backing store as soon as a surface leaves the scene. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}
