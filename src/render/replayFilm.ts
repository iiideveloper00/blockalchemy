import type { Cue, Synth } from '../audio/synth'
import { figure } from './alchemists'
import { growthMark } from './heroEffects'
import { boardAt, elementOf, growthOf, type Highlight } from '../core/replay'
import { gameUrl } from '../core/links'
import { qrPainter } from './qr'
import { regionNames } from '../i18n/atlas'
import { fmt, lng, tr } from '../ui/common'
import { biomes, landscape } from './biomes'
import { releaseCanvas } from './canvas'
import { clamp, ease, gold, highlightPainter, ivory, lettering, plate, sparks, type Brush } from './highlight'
import { palette, glyphs } from './palette'
import { gameFont, loadGameFont } from './gameFont'

const duration = 7100
const maxBytes = 6_000_000
const formats = [
  'video/mp4;codecs=avc1.42001f,mp4a.40.2',
  'video/mp4;codecs=avc1.42001f',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
]
export const supported = () =>
  typeof MediaRecorder !== 'undefined' &&
  !!HTMLCanvasElement.prototype.captureStream &&
  formats.some((mime) => MediaRecorder.isTypeSupported(mime))

function cell(c: Brush, at: number, code: number, shift = 0, alpha = 1) {
  const x = 48 + (at % 8) * 78,
    y = 331 + (at >> 3) * 78 + shift
  const col = code ? palette[elementOf(code)] : undefined
  c.save()
  c.globalAlpha = alpha
  if (col) {
    const fill = c.createLinearGradient(x, y, x + 55, y + 72)
    fill.addColorStop(0, col[0])
    fill.addColorStop(0.33, col[1])
    fill.addColorStop(1, col[2])
    c.fillStyle = fill
  } else c.fillStyle = '#223540'
  c.strokeStyle = col?.[0] ?? '#465560'
  c.lineWidth = col ? 2.3 : 1
  c.beginPath()
  c.roundRect(x + 3, y + 3, 72, 72, 8)
  c.fill()
  c.stroke()
  if (col) {
    c.fillStyle = '#ffffff40'
    c.beginPath()
    c.moveTo(x + 8, y + 8)
    c.lineTo(x + 68, y + 8)
    c.lineTo(x + 58, y + 17)
    c.lineTo(x + 17, y + 17)
    c.fill()
    lettering(c, glyphs[elementOf(code)], x + 39, y + 40, 29, col[0])
    const growth = growthOf(code)
    if (growth) growthMark(c, growth, x + 59, y + 20, 1.35)
    if (!growth && code > 5) {
      c.fillStyle = gold
      c.fillRect(x + 55, y + 58, 9, 3)
    }
  }
  c.restore()
}

async function framesForClip(clip: Highlight, url: string) {
  const qr = url !== gameUrl ? qrPainter(url) : undefined
  const id = Math.floor(clip.round / 3) % 8,
    highlight = clip.events[clip.focus]
  const region = regionNames[id][lng]
  const caption = tr(clip.legend ? 'legendHand' : 'best')
  const title = tr('title')
  const formula = fmt(clip.chips) + '  ×  ' + fmt(clip.mult)
  const [sky, legend, portrait] = await Promise.all([
    plate(landscape(id).replace('viewBox=', 'width="720" height="270" viewBox='), 720, 270),
    clip.legend ? highlightPainter(clip) : undefined,
    clip.hero === undefined ? undefined : plate(figure(clip.hero, 160), 160),
    loadGameFont(700, glyphs.join('') + region + caption),
    loadGameFont(900, title + formula + '+0123456789,'),
    loadGameFont(500, url),
  ])
  const times = clip.events.map((e, i) =>
    i <= clip.focus ? 2350 + (e.at - highlight.at) * 0.53 : 5180 + (e.at - highlight.at) * 0.37,
  )
  const landed = clip.events.map((e) => boardAt(e, 'landed'))
  const cues: { ms: number; cue: Cue; index: number }[] = []
  clip.events.forEach((event, i) => {
    if (event.drop.length) cues.push({ ms: times[i], cue: 'place', index: 0 })
    if (event.removed.length)
      cues.push({ ms: times[i] + 80, cue: 'clear', index: i === clip.focus ? clip.combo : 1 })
  })
  clip.triggers.forEach((_, i) =>
    cues.push({
      ms: clip.legend ? 3090 + 2050 * (0.11 + (0.48 * i) / clip.triggers.length) : 2470 + 120 * i,
      cue: 'relic',
      index: i,
    }),
  )
  cues.sort((a, b) => a.ms - b.ms)
  const paint = (c: Brush, ms: number) => {
    let i = 0
    while (i + 1 < times.length && times[i + 1] <= ms) i++
    const e = clip.events[i],
      focus = i === clip.focus
    const elapsed = ms - times[i],
      hold = focus ? 800 : 200
    let cells = elapsed < 0 ? e.before : elapsed < hold ? landed[i] : e.after
    const next = elapsed < 0 ? i : i + 1
    const lead = times[next] - ms
    const preview = lead > 0 && lead < 520 ? clip.events[next] : null
    if (preview) cells = preview.before
    c.fillStyle = '#10212b'
    c.fillRect(0, 0, 720, 1280)
    c.drawImage(sky, 0, 0)
    c.fillStyle = '#10202ac9'
    c.fillRect(0, 0, 720, 270)
    lettering(c, region, 360, 106, 42)
    lettering(c, caption, 360, 204, 32, gold)
    if (portrait) c.drawImage(portrait, 515, 88, 162, 162)
    c.fillStyle = '#ad986d'
    c.fillRect(32, 314, 656, 660)
    c.fillStyle = '#142630'
    c.fillRect(36, 318, 648, 652)
    for (let j = 0; j < 64; j++) cell(c, j, cells.charCodeAt(j) - 48)
    if (preview) for (const j of preview.drop) cell(c, j, preview.tile, -18 * ease(lead / 520), 0.6)
    if (elapsed >= 0 && elapsed < hold && !preview) {
      const light = Math.sin((Math.PI * elapsed) / hold)
      if (e.blast !== undefined) {
        const bx = 87 + (e.blast % 8) * 78, by = 370 + (e.blast >> 3) * 78
        sparks(c, bx, by, elapsed / hold, '#ffc182', 26)
        c.strokeStyle = '#ffb176'
        c.lineWidth = 8 * light
        c.beginPath()
        c.arc(bx, by, 20 + 108 * elapsed / hold, 0, 2 * Math.PI)
        c.stroke()
      }
      c.fillStyle = 'rgba(255,242,207,' + 0.52 * light + ')'
      for (const j of e.removed) c.fillRect(51 + (j % 8) * 78, 334 + (j >> 3) * 78, 72, 72)
      c.strokeStyle = ivory
      c.lineWidth = 4
      for (const j of e.drop) c.strokeRect(51 + (j % 8) * 78, 334 + (j >> 3) * 78, 72, 72)
    }
    const amount = Math.round(highlight.score * ease((ms - 2350) / 840))
    lettering(c, '+' + fmt(amount), 360, 1044, 72, ivory, 900)
    lettering(c, formula, 360, 1114, 32, gold, 900)
    if (ms > 2750 && ms < 3680) sparks(c, 360, 630, (ms - 2750) / 930, biomes[id][2], 37)
    if (legend && ms >= 3090 && ms < 5230) {
      c.save()
      c.globalAlpha = Math.min(1, (ms - 3090) / 170, (5230 - ms) / 180)
      legend(c, clamp((ms - 3090) / 2050))
      c.restore()
    }
    c.fillStyle = '#0c1924'
    c.fillRect(0, 1170, 720, 110)
    c.fillStyle = gold
    c.fillRect(42, 1171, 636, 1)
    c.textAlign = 'right'
    c.fillStyle = ivory
    c.font = gameFont(900, 27)
    c.fillText(title, 677, 1215)
    c.fillStyle = gold
    c.font = gameFont(500, 21)
    if (qr) {
      const size = url.length > 250 ? 192 : 104
      qr(c, 36, 1277 - size, size)
      c.font = gameFont(500, 16)
      const chunks = url.match(/.{1,52}/g)!
      const perPage = 3
      const pages = Math.ceil(chunks.length / perPage)
      const start = Math.min(pages - 1, Math.floor(ms / duration * pages)) * perPage
      chunks.slice(start, start + perPage).forEach((line, i) => c.fillText(line, 677, 1233 + i * 18, 525))
    } else c.fillText(url, 677, 1253)
  }
  return { cues, paint }
}
function encodeFilm(
  canvas: HTMLCanvasElement,
  frames: Awaited<ReturnType<typeof framesForClip>>,
  synth: Synth | undefined,
  mime: string,
  progress: (n: number) => void,
  signal: AbortSignal,
) {
  return new Promise<File>((resolve, reject) => {
    const c = canvas.getContext('2d')!
    const stream = canvas.captureStream(24)
    const { paint, cues } = frames
    let recorder: MediaRecorder
    let timer = 0,
      size = 0,
      finished = false
    const chunks: Blob[] = []
    const stop = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      for (const track of stream.getTracks()) track.stop()
    }
    const fail = (error: unknown) => {
      finished = true
      stop()
      reject(error)
    }
    const abort = () => fail(new DOMException('Aborted', 'AbortError'))
    try {
      const sound = synth?.filmSound()
      if (sound?.track) stream.addTrack(sound.track)
      let nextCue = 0
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_400_000 })
      recorder.ondataavailable = ({ data }) => {
        if (!data.size || finished) return
        size += data.size
        if (size > maxBytes) fail(Error('File limit'))
        else chunks.push(data)
      }
      recorder.onerror = () => fail(Error('Encoder failed'))
      recorder.onstop = () => {
        stop()
        if (finished) return
        if (!size || signal.aborted) return fail(Error('Empty recording'))
        const type = recorder.mimeType.split(';')[0]
        resolve(
          new File(chunks, 'blockalchemy-' + clipDate() + '.' + (type === 'video/mp4' ? 'mp4' : 'webm'), {
            type,
          }),
        )
      }
      signal.throwIfAborted()
      signal.addEventListener('abort', abort, { once: true })
      paint(c, 0)
      recorder.start(300)
      const start = performance.now()
      function draw() {
        try {
          const elapsed = performance.now() - start
          if (elapsed >= 7850) return fail(Error('Recording interrupted'))
          while (nextCue < cues.length && cues[nextCue].ms <= elapsed) {
            const cue = cues[nextCue++]
            sound?.play(cue.cue, cue.index)
          }
          paint(c, Math.min(elapsed, duration))
          progress(Math.min(99, Math.floor((100 * elapsed) / duration)))
          if (elapsed >= duration) recorder.stop()
          else timer = window.setTimeout(draw, 1000 / 24)
        } catch (error) {
          fail(error)
        }
      }
      draw()
    } catch (error) {
      fail(error)
    }
  })
}
const clipDate = () => new Date().toISOString().slice(0, 10)
export async function record(
  clip: Highlight,
  synth: Synth,
  progress: (n: number) => void,
  signal: AbortSignal,
  url = gameUrl,
) {
  const frames = await framesForClip(clip, url)
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1280
  try {
    const available = formats.filter((type) => MediaRecorder.isTypeSupported(type))
    for (const audio of synth.sound ? [synth, undefined] : [undefined]) {
      for (const mime of available) {
        signal.throwIfAborted()
        try {
          return await encodeFilm(canvas, frames, audio, mime, progress, signal)
        } catch (error) {
          if (signal.aborted) throw error
        }
      }
    }
    throw Error('No working encoder')
  } finally {
    releaseCanvas(canvas)
  }
}
