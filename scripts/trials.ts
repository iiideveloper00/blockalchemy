import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { form } from '../src/core/shapes'
import { hash, pick, random, shuffle, type Tile } from '../src/core/model'
import { openTrial, replayTrial, solveTrial, trialMove, type Trial } from '../src/core/modes'

function design(id: number, attempt: number): Trial | null {
  const chapter = Math.floor(id / 10),
    stop = id % 10
  const dice = { rng: hash(`silver-atlas/${id}/${attempt}`) }
  const depth = 1 + Math.floor((chapter + 1) / 2) + Math.floor(stop / 4)
  const boss = chapter === 4 ? (['mirror', 'picky', 'narrow'] as const)[stop % 3] : null
  const edge = Number(boss === 'narrow')
  const color = pick(dice, [0, 1, 2, 3] as const)
  const monochrome = chapter === 1 || (chapter === 5 && stop % 5 === 3)
  const final: Tile = {
    id: depth,
    shape: pick(dice, [0, 1, 2, 5, 6, 7, 12, 13, 19]),
    spin: stop % 4,
    element: color,
  }
  const footprint = (tile: Tile, cell: number) => {
    const { cells, w, h } = form(tile, boss === 'mirror')
    const x = cell % 8,
      y = cell >> 3
    if (x < edge || y < edge || x + w > 8 - edge || y + h > 8 - edge) return []
    return cells.map(([dx, dy]) => cell + dy * 8 + dx)
  }
  const center = 8 * (2 + Math.floor(random(dice) * 3)) + 2 + Math.floor(random(dice) * 3)
  const finish = footprint(final, center)
  if (!finish.length) return null
  const row = pick(dice, finish) >> 3,
    col = pick(dice, finish) % 8
  const rows = new Set([row]),
    cols = new Set([col])
  if (stop % 3 === 1 || chapter > 1) {
    const extra = finish.find((i) => i >> 3 !== row || i % 8 !== col)
    if (extra != null) {
      rows.add(extra >> 3)
      cols.add(extra % 8)
    }
  }
  const field = Array.from({ length: 64 }, (_, i) => {
    const x = i % 8,
      y = i >> 3
    if (x < edge || y < edge || x >= 8 - edge || y >= 8 - edge) return '.'
    if (!rows.has(y) && !cols.has(x)) return '.'
    return String(monochrome ? color : chapter === 3 && random(dice) < 0.45 ? 4 : pick(dice, [0, 1, 2, 3]))
  })
  for (const cell of finish) field[cell] = '+'
  const path: number[] = [],
    pieces: Tile[] = []
  for (let k = 1; k < depth; k++) {
    const options = shuffle(dice, [1, 2, 3, 4, 5, 6, 0])
    let found = false
    for (const shape of options) {
      const tile: Tile = {
        id: k,
        shape,
        spin: stop % 4,
        element: monochrome ? color : pick(dice, [0, 1, 2, 3] as const),
      }
      const cell = shuffle(
        dice,
        Array.from({ length: 64 }, (_, i) => i),
      ).find((i) => {
        const cells = footprint(tile, i)
        return cells.length && cells.every((c) => /[0-4]/.test(field[c]))
      })
      if (cell === undefined) continue
      footprint(tile, cell).forEach((c) => (field[c] = '+'))
      path.push(cell)
      pieces.push(tile)
      found = true
      break
    }
    if (!found) return null
  }
  path.push(center)
  let goal: Trial['goal'] = (['empty', 'pure', 'empty', 'stone', 'burst', 'score'] as const)[chapter]
  if (chapter === 0 && stop % 3 === 1) goal = 'burst'
  if ((chapter === 0 && stop % 3 === 2) || (chapter === 2 && stop % 3 === 1) || boss === 'picky')
    goal = 'score'
  if (chapter === 2) {
    final.enchant = goal === 'score' ? 'ember' : 'blast'
    if (final.enchant === 'blast') {
      const debris = shuffle(
        dice,
        Array.from({ length: 64 }, (_, i) => i),
      ).find(
        (i) =>
          field[i] === '.' &&
          finish.some((c) => Math.max(Math.abs((c % 8) - (i % 8)), Math.abs((c >> 3) - (i >> 3))) === 1),
      )
      if (debris === undefined) return null
      field[debris] = '4'
    }
  }
  if (boss === 'picky' && pieces[0]) pieces[0].element = color
  pieces.push(final)
  // Spare sockets and two single gems let a detour still earn a silver or bronze seal.
  const decoys = shuffle(
    dice,
    field.flatMap((c, i) => (c === '.' && footprint({ ...final, shape: 0 }, i).length ? [i] : [])),
  )
  decoys.slice(0, 1 + Math.floor(stop / 3)).forEach((i) => (field[i] = '+'))
  for (let i = 0; i < 2; i++) pieces.push({ id: depth + i, shape: 0, spin: 0, element: color })
  const pairs = [
    [2, 3],
    [17, 18],
    [2, 20],
    [21, 23],
    [7, 6],
  ]
  const t: Trial = {
    id,
    goal,
    boss,
    pattern: field.join(''),
    pieces: pieces.map(({ id: _, ...piece }) => piece),
    relics: chapter === 5 ? pairs[stop % 5] : [],
    amount: 1,
    optimal: 0,
    solution: [],
    thresholds: [depth, depth + 1, depth + 2],
  }
  if (goal === 'score') {
    t.amount = Number.MAX_SAFE_INTEGER
    const r = replayTrial(t, path)
    t.amount = Math.max(25, Math.floor((r.score * 0.96) / 25) * 25)
  } else if (goal === 'pure' || goal === 'burst') t.amount = rows.size + cols.size
  else if (goal === 'stone') {
    t.amount = field.filter((c) => c === '4').length
    if (t.amount < 2) return null
  }
  return certify(t, path)
}

// Independent colored seams teach planning the order of clears. Each lane has its own
// element and up to three gaps, but pieces from different lanes arrive interleaved.
function seams(id: number, attempt: number): Trial | null {
  const chapter = Math.floor(id / 10),
    stop = id % 10
  const dice = { rng: hash('seams/' + id + '/' + attempt) }
  const width = chapter === 7 ? 9 : 8
  const vertical = stop % 2 === 1
  const lanes = shuffle(
    dice,
    Array.from({ length: width }, (_, i) => i),
  ).slice(0, stop >= 8 ? 3 : 2)
  if (width === 9 && !lanes.includes(8)) lanes[0] = 8
  const colors = shuffle(dice, [0, 1, 2, 3] as const)
  const depth = Math.max(lanes.length, 1 + Math.floor((chapter + 1) / 2) + Math.floor(stop / 4))
  const field = Array<string>(width * width).fill('.')
  const pieces: Trial['pieces'] = [],
    path: number[] = []
  const cell = (lane: number, x: number) => (vertical ? x * width + lane : lane * width + x)
  for (const [i, lane] of lanes.entries()) {
    for (let x = 0; x < width; x++)
      field[cell(lane, x)] = String(
        (chapter === 3 || (chapter === 8 && i === 0)) && x === width - 1 ? 4 : colors[i],
      )
  }
  for (let k = 0; k < depth; k++) {
    const laneIndex = k % lanes.length,
      lane = lanes[laneIndex]
    const len = pick(dice, [1, 2, 2, 3])
    const anchors = Array.from({ length: width - len }, (_, x) => x).filter((x) =>
      Array.from({ length: len }, (_, dx) => field[cell(lane, x + dx)]).every((v) => v !== '+'),
    )
    if (!anchors.length) return null
    const x = pick(dice, anchors)
    for (let dx = 0; dx < len; dx++) field[cell(lane, x + dx)] = '+'
    path.push(cell(lane, x))
    pieces.push({ shape: [0, 1, 3][len - 1], spin: Number(vertical), element: colors[laneIndex] })
  }
  const t: Trial = {
    id,
    goal: chapter === 8 ? 'duet' : chapter === 1 ? 'pure' : chapter === 3 ? 'stone' : 'score',
    amount: chapter === 8 ? 2 : lanes.length,
    pattern: field.join(''),
    pieces,
    boss: null,
    relics: chapter === 5 ? [vertical ? 17 : 18, 30] : [],
    optimal: 0,
    solution: [],
    thresholds: [depth, depth + 1, depth + 2],
  }
  for (let i = 0; i < 2; i++) pieces.push({ shape: 0, spin: 0, element: colors[i] })
  if (t.goal === 'score') {
    t.amount = Number.MAX_SAFE_INTEGER
    t.amount = Math.floor((replayTrial(t, path).score * 0.98) / 25) * 25
  }
  return certify(t, path)
}

// The first seam releases a suspended mosaic. The second seam can only be
// completed after those gems have settled against the floor of the crucible.
function falling(id: number, attempt: number): Trial | null {
  const dice = { rng: hash('falling/' + id + '/' + attempt) }
  const field = Array<string>(64).fill('.')
  const row = 2 + (id % 3)
  const path: number[] = []
  const pieces: Trial['pieces'] = []
  const color = pick(dice, [0, 1, 2, 3] as const)
  const gap = Math.floor(random(dice) * 6)
  const len = 1 + (id % 3)
  for (let x = 0; x < 8; x++) {
    field[row * 8 + x] = String(color)
    if (x < gap || x >= gap + len)
      field[x + 8 * Math.floor(random(dice) * row)] = String(pick(dice, [0, 1, 2, 3]))
    else field[56 + x] = '+'
  }
  const anchors = shuffle(dice, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 1 + Math.floor((id % 10) / 3))
  for (const x of anchors) {
    field[row * 8 + x] = '+'
    pieces.push({ shape: 0, element: color, spin: 0 })
    path.push(row * 8 + x)
  }
  path.push(56 + gap)
  pieces.push({ shape: [0, 1, 3][len - 1], element: color, spin: 0 })
  for (let n = 0; n < 2; n++) pieces.push({ shape: 0, element: color, spin: 0 })
  return certify(
    {
      id,
      gravity: true,
      pattern: field.join(''),
      pieces,
      goal: 'lines',
      amount: 2,
      boss: null,
      relics: [],
      optimal: 0,
      solution: [],
      thresholds: [path.length, path.length + 1, path.length + 2],
    },
    path,
  )
}

function certify(t: Trial, path: number[]): Trial | null {
  const depth = path.length
  const witness = openTrial(t)
  const triggered = new Set<number>()
  for (const cell of path) {
    const result = trialMove(t, witness, cell)
    if (!result) return null
    result.triggers.forEach((id) => triggered.add(id))
  }
  if (t.relics.some((id) => !triggered.has(id))) return null
  if (witness.phase !== 'won') return null
  // The constructive witness bounds the exhaustive shortest-path search.
  t.thresholds[2] = depth
  const solution = solveTrial(t)
  if (!solution || solution.length !== depth) return null
  if (t.relics.length && solveTrial({ ...t, relics: [] })) return null
  t.solution = solution
  t.optimal = solution.length
  t.thresholds = [t.optimal, t.optimal + 1, t.optimal + 2]
  return t
}
const trials: Trial[] = []
for (let id = 0; id < 90; id++) {
  let trial: Trial | null = null
  const build =
    id >= 70
      ? seams
      : id >= 60
        ? falling
        : [1, 3, 5].includes(Math.floor(id / 10)) && [2, 5, 8, 9].includes(id % 10)
          ? seams
          : design
  for (let attempt = 0; attempt < 200 && !trial; attempt++) trial = build(id, attempt)
  assert(trial, 'No verified trial ' + id)
  assert.equal(replayTrial(trial, trial.solution).phase, 'won')
  trials.push(trial)
}
writeFileSync(
  'src/core/trials.json',
  '[\n' + trials.map((t) => '  ' + JSON.stringify(t)).join(',\n') + '\n]\n',
)
console.log('Verified 90 trials. Shortest solutions:', trials.map((t) => t.optimal).join(' '))
