import { lastHighlight, type Save } from '../core/profile'
import { version } from '../../package.json'
import { statKeys } from '../i18n/ui'
import { palette, glyphs } from '../render/palette'
import { icon } from '../render/icons'
import { bar, btn, fmt, ib, row, set, tr } from './common'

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
  const option = (key: Parameters<typeof tr>[0], value: string, pressed?: boolean, disabled = false) =>
    '<button class="pref" data-act="' + key + '"' + (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') + (disabled ? ' disabled' : '') + '><span>' + tr(key) + '</span><b>' + value + '</b></button>'
  const toggle = (key: 'leftHand' | 'largeText' | 'highContrast' | 'reducedMotion') => option(key,tr(st[key] ? 'on' : 'off'),st[key])
  const marks = st.marks || st.colors !== 'standard'
  const preview = '<div class="pref-preview" aria-hidden="true">' + icon('hand',23) +
    '<span class="sample-tray">' + palette.slice(0,4).map(([light,mid],i) =>
      '<i style="background:linear-gradient(145deg,' + light + ',' + mid + ')">' + (marks ? glyphs[i] : '') + '</i>').join('') +
    '</span><strong>128</strong></div>'
  return bar(tr('settings'), 'back', ib('about', 'info', tr('about'))) + '<main class="preferences">' + preview + '<div class="pref-grid">' +
    toggle('leftHand') + toggle('largeText') + toggle('highContrast') + option('colors',tr(st.colors)) +
    option('marks',tr(marks ? 'on' : 'off'),marks,st.colors !== 'standard') + option('haptic',tr(st.vibration)) +
    toggle('reducedMotion') + option('speed',st.speed + '×') + option('lang',tr('languageName')) +
    btn('learn',icon('book',16) + tr('learn'),'btn') + '</div><div class="volume-pair">' + range('music') + range('sound') + '</div>' +
    (backup ? btn('backup',icon('rotate') + tr('backup'),'btn') : '') + '</main>'
}
export function about() {
  return '<div class="about-game">' + row(tr('version'), version) +
    '<p>' + icon('wand') + tr('aboutCraft') + '</p><p>' + icon('lock') + tr('aboutPrivacy') + '</p>' +
    '<p>' + icon('book') + tr('aboutFont') + '</p>' +
    '<a class="btn" href="https://github.com/iiideveloper00/blockalchemy" target="_blank" rel="noopener noreferrer">' +
    icon('chain') + tr('aboutSource') + '</a></div>'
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
