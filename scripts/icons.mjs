import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
function chunk(type, data) {
  const b = Buffer.concat([Buffer.from(type), data]),
    len = Buffer.alloc(4),
    sum = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  let crc = 0xffffffff
  for (const c of b) {
    crc ^= c
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0)
  return Buffer.concat([len, b, sum])
}
function color(x, y) {
  const radius = Math.hypot(x - 0.5, y - 0.49)
  let rgb = [24, 29, 45].map((n) => n + Math.max(0, 0.5 - radius) * 32)
  if (Math.abs(radius - 0.37) < 0.003 || Math.abs(radius - 0.35) < 0.0015) rgb = [141, 115, 79]
  const xx = (x - 0.5) / 0.215,
    yy = (y - 0.58) / 0.17
  if (y > 0.5 && xx * xx + yy * yy < 1) rgb = [43 + 18 * (1 - xx), 83 + 14 * (1 - xx), 83 + 14 * (1 - xx)]
  if (
    (y > 0.5 && Math.abs(xx * xx + yy * yy - 1) < 0.07) ||
    Math.abs(Math.abs(x - 0.5) + Math.abs((y - 0.61) * 0.75) - 0.048) < 0.006
  )
    rgb = [212, 181, 123]
  const lip = ((x - 0.5) / 0.215) ** 2 + ((y - 0.5) / 0.04) ** 2
  if (lip < 1)
    rgb = lip > 0.83 ? [223, 190, 132] : [83 + 50 * (1 - lip), 176 + 30 * (1 - lip), 161 + 29 * (1 - lip)]
  for (const [cx, cy, r, g, b] of [
    [0.47, 0.29, 115, 216, 173],
    [0.516, 0.315, 78, 185, 153],
    [0.47, 0.34, 73, 178, 147],
    [0.574, 0.395, 85, 174, 204],
    [0.38, 0.415, 242, 188, 98],
  ]) {
    const dx = x - cx,
      dy = y - cy
    if (Math.abs(dx) < 0.024 && dy > -0.016 + Math.abs(dx) * 0.52 && dy < 0.036 - Math.abs(dx) * 0.52) {
      const k = dy < 0.012 - Math.abs(dx) * 0.5 ? 1.2 : dx < 0 ? 0.9 : 0.71
      rgb = [r * k, g * k, b * k]
    }
  }
  return rgb
}
for (const n of [192, 512]) {
  const buf = Buffer.alloc(n * (1 + n * 3))
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let i = y * (1 + n * 3) + 1 + x * 3
      const rgb = [0, 0, 0]
      for (const dx of [0.25, 0.75])
        for (const dy of [0.25, 0.75]) color((x + dx) / n, (y + dy) / n).forEach((v, k) => (rgb[k] += v / 4))
      rgb.forEach((v) => (buf[i++] = Math.min(255, Math.round(v))))
    }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(n)
  ihdr.writeUInt32BE(n, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  writeFileSync(
    'public/icon-' + n + '.png',
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(buf)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}
