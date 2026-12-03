import { qrPainter } from './qr'
import { releaseCanvas } from './canvas'
import { gameFont, loadGameFont } from './gameFont'
import { clearStars, level } from '../core/game'
import { alchemists, dayKey, type Run } from '../core/model'
import { trialStars, type Trial } from '../core/modes'
import { trialChapterName, trialNumber } from '../ui/trialLabel'
import { regionNames } from '../i18n/atlas'
import { heroText } from '../i18n/catalog'
import { handThumbnail } from './art'
import { enamelDefs } from './engraving'
import { heroArt, plateDefs, relicArt } from './portraits'
import { firstSage } from '../core/fusion'
import { biomes, landscape } from './biomes'
import { floor, fmt, formula, lng, tr, txt } from '../ui/views'

import { gameUrl } from '../core/links'
export { gameUrl } from '../core/links'
async function raster(body: string, width: number, height: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${enamelDefs}${plateDefs}${body}</svg>`
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  return img
}
async function printPNG(canvas: HTMLCanvasElement, name: string) {
  try {
    const blob = await new Promise<Blob>((ok, fail) =>
      canvas.toBlob((b) => (b ? ok(b) : fail(new Error('PNG'))), 'image/png'),
    )
    return new File([blob], name, { type: 'image/png' })
  } finally {
    releaseCanvas(canvas)
  }
}

export async function workshopPostcard(scene: string, title: string, caption: string) {
  const [art] = await Promise.all([
    raster(scene.replace('viewBox=', 'width="804" height="858" viewBox='), 804, 858),
    loadGameFont(700, title),
    loadGameFont(500, caption + gameUrl),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!
  const background = c.createLinearGradient(0, 0, 1080, 1350)
  background.addColorStop(0, '#304951')
  background.addColorStop(1, '#1b2736')
  c.fillStyle = background
  c.fillRect(0, 0, 1080, 1350)
  c.drawImage(art, 138, 181)
  c.strokeStyle = '#d1ae78'
  c.lineWidth = 2
  c.strokeRect(20, 20, 1040, 1310)
  c.strokeRect(138, 181, 804, 858)
  c.fillStyle = '#f1ddb4'
  c.font = gameFont(700, 62)
  c.textAlign = 'center'
  c.fillText(title, 540, 143, 920)
  c.font = gameFont(500, 37)
  c.fillText(caption, 540, 1105, 920)
  c.textAlign = 'left'
  c.font = gameFont(500, 30)
  c.fillText(gameUrl, 73, 1260)
  qrPainter(gameUrl)(c, 872, 1150, 146)
  return printPNG(canvas, 'blockalchemy-workshop-' + dayKey() + '.png')
}
export async function shareCard(r: Run, marks: boolean, url = gameUrl, trial?: Trial) {
  const hero = alchemists.indexOf(r.hero),
    chapter = trial ? Math.floor(trial.id / 10) : level(r) - 1,
    region = chapter % 8,
    date = r.daily || dayKey()
  const title = tr('title')
  const kind = tr(url !== gameUrl ? 'duelLetter' : r.daily ? 'daily' : 'record')
  const regionName = trial ? trialChapterName(trial.id) : regionNames[region][lng]
  const stage = trial ? tr('stageNumber').replace('{n}', String(trialNumber(trial.id))) : floor(r)
  const location = stage + '   ·   ' + txt(heroText[hero])
  const grade = tr('grade')
  const noSnapshot = tr('noSnapshot')
  const best = tr('best')
  const score = fmt(r.best)
  const calculation = r.bestHand ? formula(r.bestHand.chips, r.bestHand.mult, r.bestHand.score) : ''
  const footer = url === gameUrl ? tr('brand') : tr('total') + '  ' + fmt(r.total)
  const [art, figure, hand, sages] = await Promise.all([
    raster(landscape(region).replace('viewBox=', 'width="1080" height="580" viewBox='), 1080, 580),
    raster(heroArt(hero, 530), 530, 530),
    r.bestHand
      ? raster(
          handThumbnail(r.bestHand, marks).replace('viewBox=', 'width="346" height="346" viewBox='),
          346,
          346,
        )
      : null,
    Promise.all([...new Set(r.fusions ?? [])].map(i => raster(relicArt(firstSage + i, 40), 40, 40))),
    loadGameFont(500, date + location + grade + calculation + gameUrl),
    loadGameFont(700, kind + regionName + noSnapshot + best + footer),
    loadGameFont(900, title + score),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!
  const [, , glint] = biomes[region]
  const gold = '#e4c48e',
    milk = '#f4ead0'
  function type(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    weight: 500 | 700 | 900 = 700,
    max = 930,
  ) {
    c.fillStyle = color
    c.font = gameFont(weight, size)
    c.fillText(text, x, y, max)
  }
  function rule(x: number, y: number, w: number, color = gold) {
    c.fillStyle = color
    c.fillRect(x, y, w, 2)
  }
  function star(x: number, y: number, lit: boolean) {
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        d = i % 2 ? 12 : 27
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d
      if (i === 0) c.moveTo(px, py)
      else c.lineTo(px, py)
    }
    c.closePath()
    c.fillStyle = lit ? '#f3cc78' : '#31434b'
    c.strokeStyle = lit ? milk : '#87948e'
    c.lineWidth = 2
    c.fill()
    c.stroke()
  }
  const bg = c.createLinearGradient(0, 0, 950, 1350)
  bg.addColorStop(0, '#25464a')
  bg.addColorStop(0.7, '#1c303a')
  bg.addColorStop(1, '#142730')
  c.fillStyle = bg
  c.fillRect(0, 0, 1080, 1350)
  c.drawImage(art, 0, 111)
  const veil = c.createLinearGradient(0, 0, 640, 0)
  veil.addColorStop(0, '#122634e6')
  veil.addColorStop(1, '#12263400')
  c.fillStyle = veil
  c.fillRect(0, 111, 1080, 580)
  const dialX = 779,
    dialY = 385
  c.strokeStyle = '#e7d6aa91'
  for (const radius of [193, 204, 218]) {
    c.beginPath()
    c.arc(dialX, dialY, radius, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      len = i % 6 ? 5 : 11
    c.beginPath()
    c.moveTo(dialX + Math.cos(a) * 204, dialY + Math.sin(a) * 204)
    c.lineTo(dialX + Math.cos(a) * (204 - len), dialY + Math.sin(a) * (204 - len))
    c.stroke()
  }
  c.drawImage(figure, 516, 147)
  type(title, 65, 81, 47, milk, 900)
  c.textAlign = 'right'
  type(date, 1012, 79, 27, gold, 500)
  c.textAlign = 'left'
  rule(30, 110, 1020)
  type(kind, 68, 238, 28, glint)
  type(regionName, 66, 337, 70, milk, 700, 490)
  type(location, 68, 400, 31, milk, 500, 470)
  const rating = trial ? trialStars(trial, r) : r.score < r.target ? 0 : clearStars(r.score, r.target)
  for (let i = 0; i < 3; i++) star(91 + i * 65, 499, i < rating)
  type(grade, 69, 563, 23, milk, 500)
  rule(30, 691, 1020)
  c.fillStyle = '#14262f'
  c.fillRect(62, 740, 370, 370)
  c.strokeStyle = '#a79b79'
  c.strokeRect(62, 740, 370, 370)
  if (hand) c.drawImage(hand, 74, 752)
  else type(noSnapshot, 93, 937, 27, gold)
  type(best, 480, 816, 36, glint)
  rule(480, 848, 101)
  type(score, 476, 954, 85, milk, 900, 530)
  if (calculation) type(calculation, 480, 1017, 28, gold, 500, 520)
  sages.forEach((sage, i) => c.drawImage(sage, 480 + i * 44, 1061))
  rule(62, 1128, 956, '#839084')
  type(footer, 62, 1227, 48, milk)
  type(gameUrl, 63, 1283, 29, gold, 500)
  qrPainter(url)(c, 810, 1135, 182)
  c.strokeStyle = '#b8a982'
  c.lineWidth = 2
  c.strokeRect(19, 19, 1042, 1312)
  return printPNG(canvas, 'blockalchemy-' + date + '.png')
}
