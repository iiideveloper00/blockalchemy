export async function storeArtwork(input: {
  title: string; source: string; accent: string; tilt?: number; tagline?: string
}) {
  const feature = input.tagline !== undefined
  const canvas = document.createElement('canvas')
  canvas.width = feature ? 1024 : 1080
  canvas.height = feature ? 500 : 1920
  const { width, height } = canvas
  const ctx = canvas.getContext('2d', { alpha: false })!
  const source = new Image()
  source.src = input.source
  await source.decode()
  await document.fonts.load('700 106px "GenSen Game"', input.title + (input.tagline ?? ''))
  const haloX = feature ? 778 : width / 2
  const haloY = height * (feature ? .54 : .41)
  const wash = ctx.createRadialGradient(haloX, haloY, 5, haloX, haloY, height * .79)
  wash.addColorStop(0, input.accent)
  wash.addColorStop(.55, '#222538')
  wash.addColorStop(1, '#101322')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  for (let i = 0; i < (feature ? 86 : 160); i++) {
    const x = (i * 163 + 37) % width, y = (i * i * 83 + 31) % height
    const r = i % 12 === 0 ? 2.5 : 1
    ctx.fillStyle = i % 3 ? '#a9ddc688' : '#edcf8e99'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = 2
  ctx.strokeStyle = '#d4b88463'
  ctx.strokeRect(23, 23, width - 46, height - 46)
  const gem = (x: number, y: number, size: number, color: string) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.PI / 4)
    ctx.shadowBlur = size / 2
    ctx.shadowColor = color
    const face = ctx.createLinearGradient(0, -size / 2, size / 2, size / 2)
    face.addColorStop(0, '#fff2c9')
    face.addColorStop(.33, color)
    face.addColorStop(1, '#354054')
    ctx.fillStyle = face
    ctx.fillRect(-size / 2, -size / 2, size, size)
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#fff5da90'
    ctx.strokeRect(-size / 2 + 4, -size / 2 + 4, size - 8, size - 8)
    ctx.restore()
  }
  const headline = (label: string, x: number, y: number, size: number, maxWidth: number) => {
    const font = (value: number) => '700 ' + value + 'px "GenSen Game"'
    ctx.font = font(size)
    const measured = ctx.measureText(label).width
    if (measured > maxWidth) ctx.font = font(Math.floor(size * maxWidth / measured))
    const gold = ctx.createLinearGradient(0, y - size, 0, y + 10)
    gold.addColorStop(0, '#fff2ce')
    gold.addColorStop(.65, '#ffe5ad')
    gold.addColorStop(1, '#eab877')
    ctx.fillStyle = gold
    ctx.shadowColor = '#100e1a'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 6
    ctx.fillText(label, x, y)
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
  }

  if (feature) {
    const pot = { x: 777, y: 249, r: 162 }
    for (const [radius, color] of [[199, '#d6ba8160'], [181, '#d6ba8145']] as const) {
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(pot.x, pot.y, radius, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.save()
    ctx.beginPath()
    ctx.arc(pot.x, pot.y, pot.r, 0, 2 * Math.PI)
    ctx.clip()
    ctx.drawImage(source, pot.x - 225, pot.y - 225, 450, 450)
    ctx.restore()
    ctx.strokeStyle = '#e5bd80'
    ctx.beginPath()
    ctx.arc(pot.x, pot.y, pot.r, 0, 2 * Math.PI)
    ctx.stroke()
    gem(624, 109, 42, '#6bd8ba')
    gem(901, 98, 32, '#e4a466')
    gem(945, 351, 36, '#e58c98')
    gem(582, 352, 22, '#82b6e3')
    gem(858, 437, 26, '#e9bf69')
    headline(input.title, 71, 236, 80, 490)
    ctx.font = '700 32px "GenSen Game"'
    ctx.fillStyle = '#bde4d5'
    ctx.fillText(input.tagline!, 75, 302)
    ctx.fillStyle = '#ad9268'
    ctx.fillRect(75, 325, 124, 2)
    return canvas.toDataURL('image/jpeg', .96).split(',')[1]
  }

  gem(86, 331, 31, '#78cbb5')
  gem(987, 277, 26, '#dfb271')
  gem(961, 319, 13, '#9cbbe8')
  ctx.textAlign = 'center'
  headline(input.title, width / 2, 235, 125, 905)
  ctx.strokeStyle = '#d2ad75b0'
  ctx.beginPath()
  ctx.moveTo(386, 281)
  ctx.lineTo(520, 281)
  ctx.moveTo(560, 281)
  ctx.lineTo(694, 281)
  ctx.stroke()
  gem(540, 281, 13, '#e1ba7c')

  const screenWidth = 880
  const screenHeight = Math.round(screenWidth * source.height / source.width)
  const x = -screenWidth / 2, y = -screenHeight / 2
  ctx.save()
  ctx.translate(width / 2, 362 + screenHeight / 2)
  ctx.rotate(input.tilt ?? 0)
  ctx.shadowColor = '#080914'
  ctx.shadowBlur = 42
  ctx.shadowOffsetY = 16
  ctx.fillStyle = '#15192a'
  ctx.beginPath()
  ctx.roundRect(x - 16, y - 16, screenWidth + 32, screenHeight + 32, 44)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.strokeStyle = '#dfbb84'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(x, y, screenWidth, screenHeight, 29)
  ctx.clip()
  ctx.drawImage(source, x, y, screenWidth, screenHeight)
  ctx.restore()
  return canvas.toDataURL('image/png').split(',')[1]
}

export async function storeOverview(sources: string[][]) {
  const canvas = document.createElement('canvas')
  canvas.width = 2160
  canvas.height = 1580
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.fillStyle = '#101322'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (const [language, items] of sources.entries()) {
    const left = language * 1080 + 36
    const images = await Promise.all(items.map(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image
    }))
    ctx.drawImage(images[0], left + 72, 29, 864, 422)
    for (const [index, image] of images.slice(1).entries())
      ctx.drawImage(image, left + (index % 3) * 342, 478 + Math.floor(index / 3) * 548, 302, 537)
  }
  return canvas.toDataURL('image/png').split(',')[1]
}
