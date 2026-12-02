import { upcomingBetween, type Schedule } from '../core/events/festival'
import { festivalWords } from '../i18n/festival'
import { icon } from '../render/icons'
import { esc } from './controls'
import { lng } from './common'
import { asset, currentFestival, published, schedules, wordsFor } from './eventCatalog'

export const fw = (k: keyof typeof festivalWords) => festivalWords[k][lng]
export const tokenArt = (e: Schedule) => '<svg class="festival-token" aria-hidden="true" viewBox="0 0 18 18"><path d="' + e.marker.path + '" fill="' + e.marker.mid + '" stroke="' + e.marker.shade + '"/><path d="' + e.marker.shine + '" fill="none" stroke="' + e.marker.light + '" stroke-linecap="round"/></svg>'
export function countdown(e: Schedule, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(e.end) - now) / 60000))
  return [Math.floor(minutes / 1440) + fw('day'), Math.floor(minutes / 60) % 24 + fw('hour'), minutes % 60 + fw('minute')].join(' ')
}
export function clockFace(e: Schedule, now: number) {
  const mins = Math.max(0, Math.ceil((Date.parse(e.end) - now) / 60000))
  const pad = (n: number) => String(n).padStart(2, '0')
  return Math.floor(mins / 1440) + ' · ' + pad(Math.floor(mins / 60) % 24) + ':' + pad(mins % 60)
}
export function festivalClock(e: Schedule, now: number) {
  return '<time role="img" aria-label="' + esc(fw('left') + ' ' + countdown(e,now)) +
    '" data-end="' + e.id + '">' + clockFace(e,now) + '</time>'
}
export function eventBanner(now: number) {
  const e = currentFestival(now)
  if (!e) {
    const next = upcomingBetween(schedules,now)
    if (!next) return ''
    const date = new Intl.DateTimeFormat(lng ? 'en-US' : 'zh-TW', {timeZone:'Asia/Taipei', year:'numeric', month:'numeric', day:'numeric'}).format(Date.parse(next.start))
    return '<aside class="feast-banner feast-preview" role="img" aria-label="' + esc(wordsFor(next).name[lng] + ' · ' + fw('next') + ' ' + date) + '" style="--poster:url(' + asset(next,next.banner) + ')"><strong>' +
      wordsFor(next).name[lng] + '</strong><span>' + icon('calendar',14) + '<time datetime="' + next.start + '">' + date + '</time></span></aside>'
  }
  return '<button class="feast-banner label-on-hold" data-act="festival" data-n="' + e.id + '" aria-label="' +
    esc(wordsFor(e).name[lng] + ' · ' + fw('left') + ' ' + countdown(e,now)) + '" style="--poster:url(' + asset(e,e.banner) + ');--accent:' +
    e.accent + '"><strong>' + wordsFor(e).name[lng] + '</strong><span>' + icon('clock',14) + festivalClock(e,now) + '</span>' + icon('next',20) + '</button>'
}
export function archiveKey(now: number) {
  const previous = published(now).filter(e => Date.parse(e.end) <= now)
  return previous.length ? '<button class="iconbtn" data-act="festival" data-n="' + previous[0].id + '" aria-label="' + fw('archive') + '">' + icon('clock') + '</button>' : ''
}
