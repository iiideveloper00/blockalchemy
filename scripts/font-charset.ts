import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { strings } from '../src/i18n/ui'
import { festivalWords } from '../src/i18n/festival'
import { familiarNames } from '../src/i18n/workshop'
import { skyWords, starTitles } from '../src/i18n/progression'
import { glyphs } from '../src/render/palette'

const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
const punctuation = '　、。〃々〈〉《》「」『』【】〔〕〖〗〝〞〟・－−—…·⌊⌋✓◆↔'
const fullwidth = Array.from({ length: 94 }, (_, i) => String.fromCharCode(0xff01 + i)).join('')
export const uniqueChars = (text: string) =>
  [...new Set([...text].filter(c => !/[\p{Cc}\p{Cf}]/u.test(c)))].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!).join('')

function values(node: unknown): string[] {
  if (typeof node === 'string') return [node]
  return node && typeof node === 'object' ? Object.values(node).flatMap(values) : []
}
function literals(path: string, content: string) {
  const text: string[] = []
  function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) text.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(path, content, ts.ScriptTarget.ESNext, true))
  return text
}
function readStrings(folder: string, extensions: Set<string>): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return readStrings(path, extensions)
    const extension = entry.name.slice(entry.name.lastIndexOf('.'))
    if (!extensions.has(extension)) return []
    const content = readFileSync(path, 'utf8')
    return extension === '.json' ? values(JSON.parse(content)) : literals(path, content)
  })
}
export function uiCharset() {
  return uniqueChars(ascii + punctuation + fullwidth + glyphs.join('') +
    readStrings('src/i18n', new Set(['.ts', '.json'])).join('') +
    readStrings('src/core', new Set(['.json'])).join('') + '中文←')
}

export function displayCharset() {
  const keys = ['title', 'brand', 'cleared', 'win', 'lost', 'combo', 'comboRest', 'double', 'triple',
    'quad', 'perfect', 'wonDuel', 'lostDuel', 'drawDuel', 'friendly', 'trialSeal', 'trialMiss'] as const
  return uniqueChars(ascii + '−×—' + keys.flatMap(key => strings[key]).join(''))
}

export function homeCharset() {
  const keys = ['title', 'brand', 'adventure', 'resume', 'trials', 'zen', 'daily', 'welcomeBack',
    'dustToday', 'dustReady', 'installTitle', 'installAction', 'updated', 'loadFailed',
    'saveFail', 'staleSave', 'newerSave', 'corruptSave', 'recovered', 'streak', 'loginGift'] as const
  const eventLabels = readdirSync('src/i18n/events').filter(file => file.endsWith('.json')).flatMap(file => {
    const { name, items } = JSON.parse(readFileSync(join('src/i18n/events', file), 'utf8'))
    return values([name, items])
  })
  const countdown = ['left', 'day', 'hour', 'minute', 'next'] as const
  return uniqueChars(ascii + punctuation + fullwidth + '年月日' + glyphs.join('') +
    keys.flatMap(key => strings[key]).join('') + familiarNames.flat().join('') + starTitles.flat().join('') +
    countdown.flatMap(key => festivalWords[key]).join('') +
    skyWords.road.join('') + eventLabels.join(''))
}
