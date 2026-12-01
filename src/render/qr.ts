import qrcode from 'qrcode-generator'

/** Precompute once so the video painter never encodes inside its frame loop. */
export function qrPainter(url: string) {
  const code = qrcode(0, 'M')
  code.addData(url)
  code.make()
  const n = code.getModuleCount()
  return (c: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    const unit = Math.max(1, Math.floor(size / (n + 8))), side = unit * (n + 8)
    x += Math.floor((size - side) / 2)
    y += Math.floor((size - side) / 2)
    c.fillStyle = '#fff9e9'
    c.fillRect(x, y, side, side)
    c.fillStyle = '#142730'
    for (let row = 0; row < n; row++)
      for (let col = 0; col < n; col++)
        if (code.isDark(row, col)) c.fillRect(x + (4 + col) * unit, y + (4 + row) * unit, unit, unit)
  }
}
