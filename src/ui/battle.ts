import { alchemists, bosses, type Boss, type Run } from '../core/model'
import { level, movesUntilBreak, handScore } from '../core/game'
import { nodeKind } from '../core/route'
import { regionNames } from '../i18n/atlas'
import { heroText, bossText } from '../i18n/catalog'
import { biomes, landscape } from '../render/biomes'
import { figure, type Mood } from '../render/alchemists'
import { keeperArt } from '../render/portraits'
import { icon } from '../render/art'
import { control, labelled, strip } from './illustrations'
import type { Key } from '../i18n/ui'
import { fmt, formula, ib, lng, tr, txt } from './views'
import { stageName } from './atlas'

export const tip = (key: Key) => `<i class="hud-tip" aria-hidden="true">${tr(key)}</i>`
export function portrait(r: Run, mood: Mood) {
  const id = alchemists.indexOf(r.hero)
  const label =
    txt(heroText[id]) +
    (mood === 'idle'
      ? ''
      : ' · ' +
        tr(
          mood === 'victory'
            ? 'cleared'
            : mood === 'tense'
              ? 'alertFace'
              : mood === 'cheer'
                ? 'cheerFace'
                : 'combo',
        ))
  return labelled(figure(id, 58, mood), label, 'pilot ' + mood + (r.combo > 0 ? ' charged' : ''))
}
export const restingMood = (r: Run): Mood =>
  r.steps <= 3 && r.score < r.target ? 'tense' : r.combo ? 'combo' : 'idle'

function ruleSeal(r: Run, boss: Boss) {
  const rules: Record<Boss, string> = {
    stone: 'rock ×6',
    mist: 'cloud 1/3',
    mirror: 'reflect',
    picky: ['fire', 'drop', 'leaf', 'metal'][r.picky] + ' → target',
    heavy: 'cell ≥4',
    drought: 'prism +0',
    narrow: 'lock 6×6',
    greedy: 'coin −1',
    ash: 'rock +1',
    winter: 'frost chain 2',
    toll: 'sand −3',
    fossil: 'rock +2',
    eclipse: 'sun → rock',
    leviathan: 'cell ≥4 coin −1',
  }
  const period =
    boss === 'ash' || boss === 'eclipse' ? 5 : ['greedy', 'fossil', 'leviathan'].includes(boss) ? 4 : 0
  const dots = period
    ? '<span class="rule-dial">' +
      Array.from(
        { length: period },
        (_, i) => `<i class="${i <= r.turn % period ? 'lit' : ''}"></i>`,
      ).join('') +
      '</span>'
    : ''
  return '<span class="rule-seal">' + strip(rules[boss]) + dots + '</span>'
}
export function horizon(r: Run, resonance: string) {
  const layer = level(r),
    biome = (layer - 1) % 8
  const king = r.boss ? bosses.indexOf(r.boss) : -1
  const kind = nodeKind(r) || 'small'
  const stage = r.boss ? txt(bossText[king]) : stageName(r)
  const mark = r.boss ? 'citadel' : kind === 'elite' ? 'elite' : kind === 'large' ? 'grand' : 'pot'
  return `<header class="horizon" style="--sky:${biomes[biome][0]};--glint:${biomes[biome][2]}" data-biome="${biome}">
    <div class="panorama" aria-hidden="true">${landscape(biome)}</div><div class="weather" aria-hidden="true"></div>
    <div class="horizon-tools">${ib('pause', 'pause', tr('pause'))}${control('bag', icon('bag', 17) + '<b id="wallet">' + fmt(r.gold) + '</b>', tr('bag') + ' · ' + tr('gold') + ' ' + r.gold, 'gold')}</div>
    <div class="region-title"><small>${icon('compass', 13)} ${String(layer).padStart(2, '0')} <i></i> ${icon(mark, 14)} ${stage}</small><b>${regionNames[biome][lng]}</b></div>
    ${king >= 0 ? control('stageRule', '<span class="keeper-figure">' + keeperArt(king, 82) + '</span>' + ruleSeal(r, r.boss!), stage + ' · ' + txt(bossText[king], true), 'keeper-key') : ''}
    ${resonance}</header>`
}
export function chainLabel(r: Run) {
  const count = movesUntilBreak(r)
  const name = tr('combo') + ' ' + r.combo + (r.combo ? ' · ' + count + ' ' + tr('break') : '')
  return labelled(
    icon('fire', 18) +
      '<b>' +
      (r.combo || '—') +
      '</b>' +
      (r.combo
        ? '<i class="fuse">' +
          Array.from({ length: Math.min(5, count) }, () => '<i></i>').join('') +
          '</i>'
        : '') +
      tip('combo'),
    name,
    (r.combo >= 2 ? 'hot ' : '') + (r.combo && count === 1 ? 'fragile' : ''),
  )
}
export function instrumentFormula(chips?: number, mult?: number, score?: number) {
  if (
    chips !== undefined &&
    mult !== undefined &&
    score !== undefined &&
    score !== handScore(chips, mult)
  )
    return formula(chips, mult, score)
  const rounded =
    chips !== undefined && mult !== undefined && (chips * Math.round(mult * 1e6)) % 1e6 !== 0
  const power = labelled(icon('flask', 16) + tip('power'), tr('power'), 'power-mark')
  const times = labelled('×' + tip('mult'), tr('mult'), 'times-mark')
  const answer = chips === undefined || mult === undefined ? '—' : '+' + fmt(handScore(chips, mult))
  return (
    (rounded ? '⌊' : '') +
    power +
    (chips === undefined ? '—' : fmt(chips)) +
    ' ' +
    times +
    ' ' +
    (mult === undefined ? '—' : fmt(mult)) +
    (rounded ? '⌋' : '') +
    ' = ' +
    answer
  )
}
