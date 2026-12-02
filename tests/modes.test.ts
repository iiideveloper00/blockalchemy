import { describe, expect, it, vi } from 'vitest'
import * as profile from '../src/core/profile'
import { trialCatalog } from '../src/core/trialCatalog'
import {
  freshModes,
  hintCost,
  newZen,
  openTrial,
  releaseZen,
  replayTrial,
  solveTrial,
  spendHint,
  trialMove,
  trialStars,
  zenMove,
} from '../src/core/modes'
import {
  anyMove,
  checkSpace,
  draw,
  legal,
  newRun,
  place,
  startRound,
  targetFor,
  useItem,
} from '../src/core/game'
import { encode, fresh, migrate } from '../src/core/profile'
import { Journal, TrialRulesPending } from '../src/core/journal'
import { loadTrials, trialAt } from '../src/ui/lazyTrials'
import { SaveJournal, saveKey, backupKey } from '../src/core/storage'
import { boardWidth, type Run } from '../src/core/model'
import { rollShop } from '../src/core/shop'

const date = '2026-12-01'
const gem = { piece: -1, element: 1, born: 0 } as const
const dot = { id: 0, shape: 0, spin: 0, element: 0 } as const
describe('verified trial atlas', () => {
  it('contains ten distinct boards per chapter and a fixed piece for every move', () => {
    expect(new Set(trialCatalog.map((t) => t.pattern)).size).toBe(90)
    for (const [i, t] of trialCatalog.entries()) {
      expect(t.id).toBe(i)
      expect(t.pattern).toMatch(/^[.0-4+]+$/)
      expect(t.pattern).toHaveLength(i >= 70 && i < 80 ? 81 : 64)
      expect(t.pieces).toHaveLength(t.thresholds[2])
      expect(t.thresholds).toEqual([t.optimal, t.optimal + 1, t.optimal + 2])
      if (i >= 50 && i < 60) expect(t.relics).toHaveLength(2)
    }
  })
  it.each(trialCatalog)('re-solves trial $id, rules out a shorter path, and replays its certificate', (t) => {
    const r = openTrial(t)
    const before = structuredClone(r)
    const solution = solveTrial(t, r)!
    expect(r).toStrictEqual(before)
    expect(solution).toHaveLength(t.optimal)
    for (const cell of t.solution) expect(trialMove(t, r, cell)).toBeTruthy()
    expect(r.phase).toBe('won')
    expect(trialStars(t, r)).toBe(3)
    expect(trialMove(t, r, 0)).toBeNull()
  })
  it('awards silver and bronze for real solvable detours, and detects a dead end', () => {
    const t = trialCatalog[3],
      r = openTrial(t)
    const silver = trialCatalog[6],
      bronze = trialCatalog[16]
    expect(trialStars(silver, replayTrial(silver, [36, 20, 44]))).toBe(2)
    expect(trialStars(bronze, replayTrial(bronze, [19, 36, 34, 43, 47]))).toBe(1)
    trialMove(t, r, 16)
    expect(solveTrial(t, r)).toBeNull()
    expect(trialStars(t, r)).toBe(0)
  })
  it.each(trialCatalog)('independently verifies trial $id by breadth-first play', (trial) => {
    let frontier = [openTrial(trial)]
    let shortest = 0
    for (let depth = 1; depth <= trial.optimal && !shortest; depth++) {
      const next: Run[] = []
      for (const r of frontier) {
        const width = boardWidth(r)
        for (let cell = 0; cell < r.board.length; cell++) {
          if (!legal(r, r.tray[0]!, cell % width, Math.floor(cell / width))) continue
          const child = structuredClone(r)
          trialMove(trial, child, cell)
          if (child.phase === 'won') {
            shortest = depth
            break
          }
          if (child.phase === 'play') next.push(child)
        }
        if (shortest) break
      }
      frontier = next
    }
    expect(shortest, 'trial ' + trial.id).toBe(trial.thresholds[0])
  })
  it('charges hints only when affordable and refreshes the three free uses at the Taiwan date boundary', () => {
    const m = freshModes(),
      wallet = { sand: 1 }
    for (let i = 0; i < 3; i++) expect(spendHint(m, wallet, date)).toBe(true)
    expect(wallet.sand).toBe(1)
    expect(hintCost(m, date)).toBe(1)
    expect(spendHint(m, wallet, date)).toBe(true)
    expect(wallet.sand).toBe(0)
    expect(spendHint(m, wallet, date)).toBe(false)
    expect(spendHint(m, wallet, '2026-12-02')).toBe(true)
    expect(m.hints.used).toBe(1)
  })
})
describe('moonlit brew', () => {
  it.each([30, 31, 63, 64])(
    'fades exactly half of %i occupied cells and guarantees a legal move',
    (count) => {
      const r = newZen(92)
      r.board = Array.from({ length: 64 }, (_, i) =>
        (i % 2 === 0 && i < count * 2) || (i % 2 === 1 && i < (count - 32) * 2) ? gem : null,
      )
      // Scatter the looser fills across rows so the 3x3 cross cannot fit.
      r.tray = [{ ...dot, shape: 19 }, null, null]
      expect(anyMove(r)).toBe(false)
      expect(releaseZen(r)).toHaveLength(Math.ceil(count / 2))
      expect(r.board.filter(Boolean)).toHaveLength(Math.floor(count / 2))
      expect(anyMove(r)).toBe(true)
      expect(r.phase).toBe('play')
    },
  )
  it('continues beyond the adventure step limit and never credits adventure rewards or keeps a score record', () => {
    const s = fresh(),
      r = (s.modes.zen = newZen(18))
    const profile = structuredClone(s.profile)
    for (let n = 0; n < 160; n++) {
      const i = r.tray.findIndex((t) => t && r.board.some((_, c) => legal(r, t, c % 8, c >> 3)))
      const c = r.board.findIndex((_, c) => legal(r, r.tray[i]!, c % 8, c >> 3))
      expect(zenMove(r, i, c % 8, c >> 3)).toBeTruthy()
    }
    expect(r.phase).toBe('play')
    expect(r.turn).toBe(160)
    expect(r.score + r.total + r.best).toBe(0)
    expect(r.bestHand).toBeNull()
    expect(s.run).toBeNull()
    expect(s.profile).toStrictEqual(profile)
  })
})
function blocked(): Run {
  const r = newRun(619)
  r.phase = 'play'
  r.board.fill(gem)
  r.tray = [{ ...dot, shape: 1 }, null, null]
  r.items = []
  return r
}
describe('stress regressions', () => {
  it.each(['hour', 'prism', 'turn'] as const)('does not leave a full board waiting for %s', (p) => {
    const r = blocked()
    r.items = [p]
    checkSpace(r)
    expect([r.phase, r.endReason]).toEqual(['lost', 'full'])
  })
  it('keeps a genuine two-hammer rescue and searches without spending the bottles or advancing RNG', () => {
    const r = blocked()
    r.items = ['hammer', 'hammer']
    const before = structuredClone(r)
    checkSpace(r)
    expect(r).toStrictEqual(before)
    expect(useItem(r, 0, 0)).toBe(true)
    expect(r.phase).toBe('play')
    expect(useItem(r, 0, 1)).toBe(true)
    expect(anyMove(r)).toBe(true)
  })
  it('does not promise time sand after using a bottle invalidates the undo snapshot', () => {
    const r = blocked()
    r.items = ['sand', 'prism']
    expect(useItem(r, 1)).toBe(true)
    expect(r.phase).toBe('lost')
  })
  it('bounds extreme endless targets at a finite integer before they reach JSON', () => {
    const r = newRun(3)
    r.endless = true
    r.round = 2050
    r.endlessBase = 4500
    startRound(r)
    expect(r.target).toBe(Number.MAX_SAFE_INTEGER)
    expect(targetFor(2050, 10, 'witch')).toBe(Number.MAX_SAFE_INTEGER)
    expect(JSON.parse(JSON.stringify(r)).target).toBe(r.target)
  })
  it('strictly round-trips ordinary gems, stock without pieces, and assisted single-cell loans', () => {
    const s = fresh(date),
      r = (s.run = newRun(4))
    startRound(r)
    r.phase = 'play'
    r.tray = [dot, null, null]
    place(r, 0, 1, 1)
    r.phase = 'shop'
    rollShop(r, true)
    expect(migrate(encode(s), date)).toStrictEqual(s)
    r.firstRun = true
    r.deck = [{ ...dot, shape: 13, enchant: 'blast' }]
    r.board.fill(gem)
    r.board[2] = null
    draw(r)
    expect(r.tray[0]?.shape).toBe(0)
    expect(migrate(encode(s), date)).toStrictEqual(s)
  })
})
function storage() {
  const data = new Map<string, string>()
  let fail = ''
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, v: string) => {
      if (key === fail) throw Error('QuotaExceededError')
      data.set(key, v)
    },
  }
  return {
    data,
    fault: (key: string) => {
      fail = key
    },
    open: () =>
      new SaveJournal(
        () => store,
        () => date,
      ),
  }
}
describe('save journal', () => {
  it.each(['1000', 1000.5])('recovers the backup for malformed trial ID %j without loading its festival', async id => {
    const disk = storage(), save = fresh(date)
    save.modes.trial = { id: 0, moves: [] }
    save.profile.sand = 24
    disk.data.set(backupKey, encode(save))
    disk.data.set(saveKey, JSON.stringify({ ...save, modes: { ...save.modes, trial: { id, moves: [] } } }))
    await loadTrials(0)
    const journal = new Journal(() => ({
      getItem: key => disk.data.get(key) ?? null,
      setItem: (key, value) => { disk.data.set(key, value) },
    }), () => date, trialAt)
    expect(journal.load()).toEqual(save)
    expect(journal.issue).toBe('recovered')
    expect(journal.write(save)).toBe(true)
    expect(disk.data.get(backupKey)).toBe(encode(save))
  })
  it('protects both upgraded save slots from a version 5 client at startup', () => {
    const disk = storage(), writer = disk.open()
    const save = writer.load()
    save.profile.settings.vibration = 'weak'
    save.profile.sand = 12
    expect(writer.write(save)).toBe(true)
    save.profile.sand++
    expect(writer.write(save)).toBe(true)
    const before = new Map(disk.data)
    for (const key of [saveKey, backupKey]) expect(JSON.parse(before.get(key)!).version).toBeGreaterThan(5)
    // Exercise the journal's newer-save guard with the cached client's version ceiling.
    const ceiling = vi.spyOn(profile, 'SAVE_VERSION', 'get').mockReturnValue(5 as typeof profile.SAVE_VERSION)
    try {
      const cached = disk.open(), session = cached.load()
      expect(cached.issue).toBe('newerSave')
      session.profile.sand++
      expect(cached.write(session)).toBe(false)
      expect(disk.data).toEqual(before)
    } finally {
      ceiling.mockRestore()
    }
  })
  it('preserves a trial saved by another tab until its replay rules are available', () => {
    const disk = storage()
    let ready = false
    const journal = new Journal(
      () => ({ getItem: key => disk.data.get(key) ?? null, setItem: (key, value) => { disk.data.set(key, value) } }),
      () => date,
      id => { if (!ready) throw new TrialRulesPending(); return trialCatalog[id] },
    )
    const local = journal.load()
    const external = fresh(date)
    external.modes.trial = { id: 0, moves: [] }
    disk.data.set(saveKey, encode(external))
    expect(() => journal.write(local)).toThrow(TrialRulesPending)
    expect(disk.data.get(saveKey)).toBe(encode(external))
    expect(disk.data.has(backupKey)).toBe(false)
    ready = true
    expect(journal.write(local)).toBe(false)
    expect(journal.load()).toEqual(external)
    external.profile.sand++
    expect(journal.write(external)).toBe(true)
    expect(journal.backup()?.modes.trial).toEqual({ id: 0, moves: [] })
  })
  it('rotates only distinct successful states, restores explicitly, and retains mode and adventure progress', () => {
    const disk = storage(),
      journal = disk.open(),
      s = journal.load()
    s.run = newRun(61)
    s.modes.trial = { id: 0, moves: [] }
    s.modes.zen = newZen(2)
    journal.write(s)
    const original = structuredClone(s)
    s.profile.sand = 2
    journal.write(s)
    journal.write(s)
    expect(disk.open().load()).toStrictEqual(s)
    expect(journal.backup()).toStrictEqual(original)
    expect(journal.restore()).toStrictEqual(original)
    expect(disk.open().load()).toStrictEqual(original)
  })
  it.each(['{', 'null', '{"version":4,"profile":{"settings":{"music":"oops"}}}'])(
    'recovers from invalid main data %s without backing up corruption',
    (raw) => {
      const disk = storage(),
        backup = fresh(date)
      backup.profile.sand = 26
      disk.data.set(backupKey, encode(backup))
      disk.data.set(saveKey, raw)
      const journal = disk.open(),
        s = journal.load()
      expect(s).toStrictEqual(backup)
      expect(journal.issue).toBe('recovered')
      s.profile.sand++
      journal.write(s)
      expect(journal.backup()).toStrictEqual(backup)
    },
  )
  it('rejects a malformed shape even inside undo without a white screen', () => {
    const disk = storage(),
      s = fresh(date)
    s.run = newRun(1)
    s.undo = structuredClone(s.run)
    s.undo.deck[0].shape = 999
    disk.data.set(saveKey, encode(s))
    const j = disk.open()
    expect(j.load().run).toBeNull()
    expect(j.issue).toBe('corruptSave')
  })
  it('leaves a newer save untouched across autosaves until the user explicitly restores', () => {
    const disk = storage(),
      raw = '{"version":90}',
      backup = fresh(date)
    disk.data.set(saveKey, raw)
    disk.data.set(backupKey, encode(backup))
    const j = disk.open(),
      s = j.load()
    expect(j.issue).toBe('newerSave')
    s.profile.sand++
    expect(j.write(s)).toBe(false)
    expect(disk.data.get(saveKey)).toBe(raw)
    expect(j.restore()).toEqual(backup)
  })
  it.each([saveKey, backupKey])(
    'retains a usable save when quota is exhausted writing %s and retries',
    (key) => {
      const disk = storage(),
        j = disk.open(),
        s = j.load()
      j.write(s)
      s.profile.sand++
      disk.fault(key)
      expect(j.write(s)).toBe(false)
      expect(disk.open().load().profile.sand).toBe(0)
      disk.fault('')
      expect(j.write(s)).toBe(true)
      expect(disk.open().load().profile.sand).toBe(1)
    },
  )
  it('opens v2 adventure and undo profiles that predate the motion preference and daily played flag', () => {
    const s = fresh(date)
    s.run = newRun(701)
    startRound(s.run)
    s.undo = structuredClone(s.run)
    s.undoProfile = structuredClone(s.profile)
    const raw = JSON.parse(encode(s))
    raw.version = 2
    delete raw.modes
    for (const p of [raw.profile, raw.undoProfile]) {
      delete p.settings.reducedMotion
      delete p.daily.played
    }
    for (const r of [raw.run, raw.undo]) delete r.route
    const disk = storage()
    disk.data.set(saveKey, JSON.stringify(raw))
    const j = disk.open(),
      recovered = j.load()
    expect(j.issue).toBeUndefined()
    expect(recovered.undo?.seed).toBe(701)
    expect(recovered.undoProfile?.settings.reducedMotion).toBe(false)
  })
  it('boots in memory when localStorage access itself is denied', () => {
    const j = new SaveJournal(
      () => {
        throw Error('SecurityError')
      },
      () => date,
    )
    const s = j.load()
    expect(s.profile.sand).toBe(0)
    expect(j.write(s)).toBe(false)
    expect(j.backup()).toBeNull()
  })
})
