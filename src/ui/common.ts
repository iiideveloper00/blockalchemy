import { strings, sets, type Key } from '../i18n/ui'
import type { Entry } from '../i18n/catalog'
import { icon } from '../render/icons'

export type Screen =
  | 'letter' | 'opponents'
  | 'leaderboard'
  | 'festival' | 'road'
  | 'trials' | 'trial' | 'zen'
  | 'clear'
  | 'home'
  | 'workshop' | 'familiars'
  | 'tutorial'
  | 'departure'
  | 'route'
  | 'event'
  | 'reward'
  | 'camp'
  | 'choose'
  | 'intro'
  | 'play'
  | 'shop'
  | 'end'
  | 'tasks'
  | 'awards'
  | 'codex'
  | 'looks'
  | 'stats'
  | 'settings'
  | 'bag'
export let lng: 0 | 1 = 0
export const language = (lang: 'zh' | 'en') => {
  lng = lang === 'en' ? 1 : 0
}
export const tr = (k: Key) => strings[k][lng] as string
export const txt = (e: Entry, desc = false) => e[lng + (desc ? 2 : 0)]
export const set = (k: keyof typeof sets, i: number) => sets[k][i]?.[lng] ?? ''
const numberFormats = ['zh-TW', 'en-US'].map(
  (locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }),
)
export const fmt = (n: number) => numberFormats[lng].format(n)
export function btn(action: string, label: string, cls = 'btn', n?: number, disabled = false) {
  return (
    '<button type="button" class="' +
    cls +
    '" data-act="' +
    action +
    '" ' +
    (n === undefined ? '' : 'data-n="' + n + '" ') +
    (disabled ? 'disabled' : '') +
    '>' +
    label +
    '</button>'
  )
}
export function ib(action: string, key: string, label: string, n?: number) {
  return (
    '<button class="iconbtn" data-act="' +
    action +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '" ' +
    (n === undefined ? '' : 'data-n="' + n + '"') +
    '>' +
    icon(key) +
    '</button>'
  )
}
export const row = (a: string, b: string) =>
  '<div class="row"><span>' + a + '</span><strong>' + b + '</strong></div>'
export const tag = (key: string, str: string) => '<span class="tag">' + icon(key, 15) + str + '</span>'
export const bar = (title: string, back = 'back', right = '') =>
  '<header class="bar">' +
  ib(back, 'back', tr('back')) +
  '<strong>' +
  title +
  '</strong>' +
  (right || '<i></i>') +
  '</header>'
