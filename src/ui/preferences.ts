import { lastHighlight, type Save } from '../core/profile'
import { statKeys } from '../i18n/ui'
import { icon } from '../render/icons'
import { bar, btn, fmt, row, set, tr } from './common'

export function settings(s: Save, backup = false) {
  const st = s.profile.settings
  const range = (k: 'music' | 'sound') =>
    '<label class="range"><span>' +
    tr(k) +
    '</span><input aria-label="' +
    tr(k) +
    '" type="range" min="0" max="100" value="' +
    Math.round(st[k] * 100) +
    '" data-range="' +
    k +
    '"></label>'
  return (
    bar(tr('settings')) +
    '<div class="scroll"><div class="panel">' +
    row(tr('lang'), btn('lang', tr('languageName'), 'pill')) +
    row(tr('speed'), btn('speed', st.speed + '×', 'pill')) +
    row(tr('haptic'), btn('haptic', tr(st.vibration ? 'on' : 'off'), 'pill')) +
    row(tr('reducedMotion'), btn('reducedMotion', tr(st.reducedMotion ? 'on' : 'off'), 'pill')) +
    row(tr('marks'), btn('marks', tr(st.marks ? 'on' : 'off'), 'pill')) +
    range('music') +
    range('sound') +
    '</div>' +
    btn('learn', icon('book') + tr('learn'), 'btn') +
    (backup ? btn('backup',icon('rotate') + tr('backup'),'btn') : '') +
    '</div>'
  )
}
export function stats(s: Save) {
  const p = s.profile
  return (
    bar(tr('stats')) +
    '<div class="scroll"><div class="panel">' +
    statKeys.map((k, i) => row(set('stats', i), fmt(p.stats[k]))).join('') +
    row(tr('endDepth'), fmt(p.endless.floor)) +
    row(tr('endPoints'), fmt(p.endless.score)) +
    (lastHighlight(s) ? btn('lastFilm', icon('share', 18) + tr('lastFilm'), 'btn') : '') +
    '</div></div>'
  )
}
