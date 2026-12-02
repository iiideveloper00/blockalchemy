import { fuseLength, type Result, type Run } from '../core/model'
import { chargeSvg, growthSvg } from '../render/heroEffects'
import { fmt, tr } from './common'

export function fuseMeter(r: Run, previous = r.fuse ?? 0) {
  if (r.hero !== 'sapper') return ''
  const charge = r.fuse ?? 0
  return `<span class="sapper-fuse${charge === fuseLength ? ' armed' : ''}" role="img"
    aria-label="${tr(charge === fuseLength ? 'fuseReady' : 'fuseCharge')} · ${charge}/${fuseLength}"
    style="--last:${Math.max(0, previous - .5)};--charge:${Math.max(0, charge - .5)}">` +
    chargeSvg(22) + '<span class="fuse-track">' +
    Array.from({ length: fuseLength }, (_, i) => `<i${charge > i ? ' class="lit"' : ''}></i>`).join('') +
    (charge ? '<b class="fuse-spark"></b>' : '') + '</span></span>'
}

export const chargeBadge = chargeSvg(26)

export function previewReadout(res: Result, score: string) {
  return score + (res.flowers
    ? `<span class="flower-bonus" role="img" aria-label="${tr('bloom')} +${fmt(res.flowers)} ${tr('mult')}"><svg aria-hidden="true" width="22" height="22" viewBox="-13 -13 26 26">${growthSvg(3, 0, 0)}</svg>+${fmt(res.flowers)}</span>`
    : '')
}
