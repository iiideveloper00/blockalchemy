import { lastHighlight, type Save } from '../core/profile'
import { version } from '../../package.json'
import { statKeys } from '../i18n/ui'
import { palette, glyphs } from '../render/palette'
import { icon } from '../render/icons'
import { esc, iconControl, labelled } from './controls'
import { bar, btn, fmt, ib, lng, set, tr } from './common'

export function settings(s: Save, backup = false) {
  const st = s.profile.settings
  const range = (k: 'music' | 'sound', mark: string) =>
    '<label class="range" title="' + tr(k) + '">' + icon(mark) + '<input aria-label="' +
    tr(k) +
    '" type="range" min="0" max="100" value="' +
    Math.round(st[k] * 100) +
    '" data-range="' +
    k +
    '"></label>'
  const option = (key: Parameters<typeof tr>[0], mark: string, value: string, state: string, show = true, pressed?: boolean, disabled = false) => {
    const label = esc(tr(key) + ' · ' + state)
    return '<button class="pref" data-hold-label data-act="' + key + '" aria-label="' + label + '" title="' + label + '"' +
      (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') + (disabled ? ' disabled' : '') + '>' + icon(mark) +
      (show ? '<span>' + tr(key) + '</span>' : '') + '<b>' + value + '</b></button>'
  }
  const toggle = (key: 'leftHand' | 'largeText' | 'highContrast' | 'reducedMotion', mark: string) =>
    option(key, mark, icon(st[key] ? 'check' : 'x', 16), tr(st[key] ? 'on' : 'off'), true, st[key])
  const marks = st.marks || st.colors !== 'standard'
  const preview = '<div class="pref-preview" aria-hidden="true">' + icon('hand',23) +
    '<span class="sample-tray">' + palette.slice(0,4).map(([light,mid],i) =>
      '<i style="background:linear-gradient(145deg,' + light + ',' + mid + ')">' + (marks ? glyphs[i] : '') + '</i>').join('') +
    '</span><strong>128</strong></div>'
  return bar(tr('settings'), 'back', ib('about', 'info', tr('about'))) + '<main class="preferences">' + preview + '<div class="pref-grid">' +
    toggle('leftHand', 'hand') + toggle('largeText', 'type') + toggle('highContrast', 'contrast') + option('colors', 'prism', tr(st.colors), tr(st.colors), false) +
    option('marks', 'gem', icon(marks ? 'check' : 'x', 16), tr(marks ? 'on' : 'off'), true, marks, st.colors !== 'standard') +
    option('haptic', 'vibration', icon(st.vibration === 'off' ? 'x' : st.vibration === 'strong' ? 'double' : 'check', 16), tr(st.vibration)) +
    toggle('reducedMotion', 'spark') + option('speed', 'clock', st.speed + '×', st.speed + '×') +
    option('lang', 'language', tr('languageName'), tr('languageName'), false) +
    iconControl('learn', 'book', tr('learn'), 'btn') + '</div><div class="volume-pair">' + range('music', 'music') + range('sound', 'volume') + '</div>' +
    (backup ? btn('backup',icon('rotate') + tr('backup'),'btn') : '') + '</main>'
}
export const aboutDetails = ['aboutCraft', 'aboutPrivacy', 'aboutFont'] as const
export function about() {
  return '<div class="about-game">' + labelled(icon('info') + version, tr('version') + ' ' + version, 'about-version') +
    aboutDetails.map((key,i) => i === 1 ? '' : iconControl('aboutDetail', ['wand','lock','book'][i], tr(key), 'btn', i)).join('') +
    '<a class="btn" aria-label="' + esc(tr('aboutPrivacy')) + '" title="' + esc(tr('aboutPrivacy')) + '" href="/privacy#' +
    (lng ? 'en' : 'zh') + '">' + icon('lock') + '</a>' +
    '<a class="btn" aria-label="' + esc(tr('aboutSource')) + '" title="' + esc(tr('aboutSource')) + '" href="https://github.com/iiideveloper00/blockalchemy" target="_blank" rel="noopener noreferrer">' +
    icon('chain') + '</a></div>'
}
export function statEntries(s: Save) {
  const p = s.profile
  return [...statKeys.map((key,i) => ({ label:set('stats',i), short:key === 'multi' ? tr('multiShort') : set('stats',i), value:p.stats[key] })),
    { label:tr('endDepth'), short:tr('endDepth'), value:p.endless.floor },
    { label:tr('endPoints'), short:tr('endPoints'), value:p.endless.score }]
}
export function stats(s: Save) {
  const marks = ['play','award','compass','mult','chain','lines','cell','coin','drop','check','bag','crossing','flask','infinity','target']
  return bar(tr('stats')) + '<div class="scroll"><div class="panel stat-panel">' +
    statEntries(s).map(({label,short,value},i) =>
      '<button class="btn stat-tile" data-act="statInfo" data-n="' + i + '" data-hold-label aria-label="' + esc(label + ' ' + fmt(value)) + '">' +
      icon(marks[i] ?? 'stats', 18) + '<span>' + short + '</span>' + '<strong>' + fmt(value) + '</strong></button>').join('') +
    (lastHighlight(s) ? btn('lastFilm', icon('share', 18) + tr('lastFilm'), 'btn') : '') +
    '</div></div>'
}
