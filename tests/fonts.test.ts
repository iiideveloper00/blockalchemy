import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { displayCharset, uiCharset } from '../scripts/font-charset'

const read = (path: string) => readFileSync('public/fonts/' + path, 'utf8')
const missing = (required: string, available: string) => [...required].filter(c => !available.includes(c))

it('keeps the bundled character sets current with the UI, trial and event data', () => {
  const hint = '請執行 npm.cmd run fonts，並更新 public/fonts 與 src/ui/font-faces.css'
  const requested = uiCharset()
  expect(missing(requested, read('charset.txt')), hint).toEqual([])
  const coverage = JSON.parse(read('coverage.json')) as Record<string, string>
  // Floor brackets and six decorative keeper seals use the system fallback.
  const supported = requested.replace(/[⌊⌋⌛▰☾✥❄⬡]/g, '')
  for (const weight of ['medium', 'bold']) {
    expect(missing(supported, coverage['ui-' + weight] + coverage['ui-' + weight + '-extra']), hint).toEqual([])
  }
  expect(missing(displayCharset(), coverage['display-heavy']), hint).toEqual([])
})
