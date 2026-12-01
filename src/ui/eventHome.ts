import { upcomingBetween, type Schedule } from '../core/events/festival'
import { festivalWords } from '../i18n/festival'
import { icon } from '../render/icons'
import { lng } from './common'
import { asset, currentFestival, published, schedules, wordsFor } from './eventCatalog'

export const fw = (k: keyof typeof festivalWords) => festivalWords[k][lng]
export const tokenArt = (e: Schedule) => '<svg class="festival-token" aria-hidden="true" viewBox="0 0 18 18"><path d="' + e.marker.path + '" fill="' + e.marker.mid + '" stroke="' + e.marker.shade + '"/><path d="' + e.marker.shine + '" fill="none" stroke="' + e.marker.light + '" stroke-linecap="round"/></svg>'
export function countdown(e: Schedule, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(e.end) - now) / 60000))
  return [Math.floor(minutes / 1440) + fw('day'), Math.floor(minutes / 60) % 24 + fw('hour'), minutes % 60 + fw('minute')].join(' ')
}
export function eventBanner(now: number) {
  const e = currentFestival(now)
  if (!e) {
    const next = upcomingBetween(schedules,now)
    if (!next) return ''
    const date = new Intl.DateTimeFormat(lng ? 'en-US' : 'zh-TW', {timeZone:'Asia/Taipei', year:'numeric', month:'short', day:'numeric'}).format(Date.parse(next.start))
    return '<aside class="feast-banner feast-preview" style="--poster:url(' + asset(next,next.banner) + ')"><strong>' +
      wordsFor(next).name[lng] + '</strong><span>' + icon('clock',14) + fw('next') + ' · <time datetime="' + next.start + '">' + date + '</time></span></aside>'
  }
  return '<button class="feast-banner" data-act="festival" data-n="' + e.id + '" style="--poster:url(' + asset(e,e.banner) + ');--accent:' + e.accent + '"><strong>' +
    wordsFor(e).name[lng] + '</strong><span>' + icon('clock',14) + fw('left') + ' <time data-end="' + e.id + '">' + countdown(e,now) + '</time></span>' + icon('next',20) + '</button>'
}
export function archiveKey(now: number) {
  const previous = published(now).filter(e => Date.parse(e.end) <= now)
  return previous.length ? '<button class="iconbtn" data-act="festival" data-n="' + previous[0].id + '" aria-label="' + fw('archive') + '">' + icon('clock') + '</button>' : ''
}
