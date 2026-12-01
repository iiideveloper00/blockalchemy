import { describe, expect, it } from 'vitest'
import sakura from '../src/core/events/sakura/schedule.json'
import { earn, reconcile, redeem, ruleFor, wearPrize } from '../src/core/events/festival'
import { decodeChallenge, encodeChallenge, fromResult, verdict, verifyTrial } from '../src/core/challenge'
import { chooseNode, newRun, place } from '../src/core/game'
import { replayTrial, trialStars } from '../src/core/modes'
import { RULES_VERSION } from '../src/core/model'
import { decodeSave, encode, fresh } from '../src/core/profile'
import { currentFestival, loadProgram, loadPuzzles, programFor, scheduleForTrial } from '../src/ui/eventCatalog'
import { eventBanner } from '../src/ui/eventHome'

describe('春櫻煉金祭', () => {
  it('switches the home card at the Taiwan boundaries', () => {
    const banner = (instant: string) => eventBanner(Date.parse(instant))
    expect(banner('2027-03-02T15:59:59.999Z')).toContain('元宵提燈會')
    for (const instant of ['2027-03-02T16:00:00Z', '2027-03-19T15:59:59.999Z']) {
      expect(currentFestival(Date.parse(instant))).toBeUndefined()
      expect(banner(instant)).toContain('春櫻煉金祭')
      expect(banner(instant)).toContain('下一檔預告')
    }
    expect(currentFestival(Date.parse('2027-03-19T16:00:00Z'))).toEqual(sakura)
    expect(banner('2027-03-19T16:00:00Z')).toContain('17天 0時 0分')
    for (const instant of ['2027-04-05T15:59:00Z', '2027-04-05T15:59:59.999Z']) {
      expect(banner(instant)).toContain('0天 0時 1分')
    }
    expect(currentFestival(Date.parse('2027-04-05T16:00:00Z'))).toBeUndefined()
  })

  it('collects a marked line, redeems all six looks and settles the remaining petals once', async () => {
    const now = Date.parse('2027-04-05T23:59:00+08:00')
    await loadProgram(sakura)
    const program = programFor(sakura)
    const save = fresh('2027-04-05')
    const profile = save.profile
    const ledger = reconcile(profile, sakura, now)!
    const run = newRun(86, 'apprentice', 0, '', undefined, false, undefined, ruleFor(sakura))
    chooseNode(run, run.route.rows[0].indexOf('small'))
    run.phase = 'play'
    for (let x = 0; x < 7; x++) {
      run.board[x] = { element: 1, born: 0, piece: 0, ...(x < 2 && { marked: true }) }
    }
    run.tray[0] = { shape: 0, spin: 0, id: 1, element: 1, marked: true }
    const clear = place(run, 0, 7, 0)!
    expect(clear.drops).toBe(3)
    expect(earn(profile, sakura, program, clear, now)).toBe(3)
    expect(ledger.total.drops).toBe(3)
    expect(program.shop.map(item => item.kind).sort()).toEqual(['board','frame','material','material','pot','title'])
    ledger.tokens += 8 + program.shop.reduce((sum, item) => sum + item.cost, 0)
    for (const item of program.shop) expect(redeem(profile, sakura, item, now)).toBe(true)
    const closed = Date.parse('2027-04-06T00:00:00+08:00')
    const restored = decodeSave(encode(save), '2027-04-06').profile
    const sand = restored.sand
    for (const time of [closed, closed + 86400000]) reconcile(restored, sakura, time)
    expect(restored.sand).toBe(sand + 3)
    expect(restored.festivals[sakura.id]).toMatchObject({ tokens: 0, converted: 3 })
    for (const item of program.shop) expect(wearPrize(restored, sakura, item)).toBe(true)
  })

  it('resolves all eight new invitations by their permanent trial IDs', async () => {
    const trials = await loadPuzzles(sakura)
    expect(trials).toHaveLength(8)
    for (const trial of trials) {
      const run = replayTrial(trial, trial.solution)
      const token = encodeChallenge(fromResult(run, '春櫻', 124, { id: trial.id, moves: trial.solution }))
      const invite = decodeChallenge(token)
      expect(scheduleForTrial(invite.trial!)).toEqual(sakura)
      expect(verifyTrial(invite, trial)).toBe(true)
      expect(trialStars(trial, run)).toBe(3)
      expect(verdict(invite, run.total)).toBe('drawDuel')
    }
  })

  // Fixed links also catch changes to the scores or moves of previously published puzzles.
  it.each([
    ['HgACAwrMCAAaAHIAzAgABEx1bmFWAQBWASHN1-Bu', 'lantern', 86],
    ['IAACAgroBwAYAGgA6AcABEx1bmGoAQEAqAEBG9qE6E0', 'solstice', 168],
  ] as const)('replays a published invitation %s', async (token, slug, total) => {
    const invite = decodeChallenge(token)
    const pack = scheduleForTrial(invite.trial!)!
    expect(pack.slug).toBe(slug)
    const trial = (await loadPuzzles(pack)).find(t => t.id === invite.trial)!
    const run = replayTrial(trial, invite.moves!)
    expect(run.phase).toBe('won')
    expect(run.total).toBe(total)
    expect(verifyTrial(invite, trial)).toBe(true)
    expect(verdict(invite, run.total)).toBe(invite.version === RULES_VERSION ? 'drawDuel' : 'friendly')
  })
})
