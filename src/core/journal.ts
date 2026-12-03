import type { BoardEvent, Highlight, ReplayLog } from './replay'
import { mutations } from './calendar'
import { achievementRules, decodeSave, encode, fresh, SAVE_VERSION, type Profile, type Save } from './profile'
import { potionSlots, fuseLength, alchemists, bosses, enchants, potions, type Piece, type Run } from './model'
import { newRun } from './game'
import { relics } from './relics'
import { shapes } from './shapes'
import type { Trial } from './modes'
import { replayTrial } from './modes'
import { cleanName, decodeChallenge, maxRankActions } from './challenge'
import { validWorkshop } from './workshop'
import { firstSage, paired, recipes } from './fusion'
import { slots } from './shop'

export type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void }
type Issue = 'staleSave' | 'newerSave' | 'corruptSave' | 'recovered' | 'saveFail'
/** A deferred ruleset is different from an invalid replay. Retry before replacing either slot. */
export class TrialRulesPending extends Error { constructor(readonly id?: number) { super() } }
export const saveKey = 'blockalchemy.save'
export const backupKey = saveKey + '.backup'
const idx = (n: number, length: number) => Number.isInteger(n) && n >= 0 && n < length
const list = <T>(values: T[], test: (v: T) => boolean) => Array.isArray(values) && values.every(test)
const ints = (values: number[], length: number) => list(values, (v) => idx(v, length))
const finite = (v: number) => typeof v === 'number' && Number.isFinite(v)
function primitives(shape: object, data: object) {
  if (!data || typeof data !== 'object') return false
  return Object.entries(shape).every(([key, sample]) => {
    const value = (data as Record<string, unknown>)[key]
    return typeof sample === 'number'
      ? typeof value === 'number' && Number.isFinite(value)
      : typeof sample === 'boolean' || typeof sample === 'string'
        ? typeof value === typeof sample
        : true
  })
}
const reference = fresh()
const model = newRun(0)
const piece = (p: Piece) =>
  !!p &&
  Number.isInteger(p.id) &&
  idx(p.shape, shapes.length) &&
  idx(p.element, 4) &&
  (p.enchant === undefined || enchants.includes(p.enchant))
const dayString = (v: string) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
function profile(p: Profile) {
  if (!p?.festivals || typeof p.festivals !== 'object' || Array.isArray(p.festivals)) return false
  const ledgers = Object.values(p.festivals)
  if (!ledgers.every(l => l && nat(l.tokens) && dayString(l.day) && ints(l.owned, 65536) &&
    ints(l.paid, 65536) && ints(l.dailyPaid, 3) && [l.today, l.total].every(c => c &&
      [c.placed,c.lines,c.drops,c.chains].every(nat)) && l.stars && Object.values(l.stars).every(v => idx(v, 4)) &&
    (l.converted === undefined || (nat(l.converted) && l.tokens === 0)))) return false
  const prize = (id: number) => id >= 100 && ledgers.some(l => l.owned.includes(id))
  return (
    validWorkshop(p.workshop) &&
    ints(p.recipes, recipes.length) && new Set(p.recipes).size === p.recipes.length &&
    ints(p.equipped, firstSage) &&
    idx(p.fusionTip, 3) &&
    primitives(reference.profile, p) &&
    primitives(reference.profile.stats, p.stats) &&
    primitives(reference.profile.settings, p.settings) &&
    ['zh', 'en'].includes(p.settings.language) &&
    ['standard','redGreen','blueYellow'].includes(p.settings.colors) &&
    ['off','weak','strong'].includes(p.settings.vibration) &&
    [1, 2, 4].includes(p.settings.speed) &&
    [p.settings.music, p.settings.sound].every((v) => v >= 0 && v <= 1) &&
    idx(p.heat, 11) &&
    primitives(reference.profile.sky, p.sky) &&
    [p.sky.season, p.sky.xp, p.sky.tickets].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    ints(p.sky.claimed, 40) &&
    ints(p.sky.owned, 34) &&
    ints(p.sky.stamps, mutations.length) &&
    list(p.sky.titles, id => idx(id, 14) || prize(id)) &&
    (p.sky.title === -1 || p.sky.titles.includes(p.sky.title)) &&
    (idx(p.sky.material, 12) || prize(p.sky.material)) &&
    (idx(p.sky.pot, 6) || prize(p.sky.pot)) &&
    (idx(p.sky.frame, 8) || prize(p.sky.frame)) &&
    (idx(p.theme, 8) || prize(p.theme)) &&
    ints(p.heroes, alchemists.length) &&
    p.heroes.length > 0 &&
    ints(p.themes, 8) &&
    ints(p.achievements, achievementRules.length) &&
    ints(p.titles, 4) &&
    p.seals.length === alchemists.length &&
    ints(p.seals, 11) &&
    p.mastery.length === alchemists.length &&
    list(p.mastery, finite) &&
    p.seen.length === 4 &&
    p.seen.every((a, i) => ints(a, [relics.length, enchants.length, bosses.length, alchemists.length][i])) &&
    list(p.tips, (t) => ['shop', 'boss', 'potion', 'hud', 'route'].includes(t)) &&
    primitives(reference.profile.endless, p.endless) &&
    primitives(reference.profile.login, p.login) &&
    primitives(reference.profile.daily, p.daily) &&
    dayString(p.daily.day) &&
    p.daily.progress.length === 3 &&
    list(p.daily.progress, finite) &&
    p.daily.claimed.length === 3 &&
    list(p.daily.claimed, (b) => typeof b === 'boolean')
  )
}
const phases = ['route', 'play', 'intro', 'reward', 'camp', 'event', 'shop', 'lost', 'won']
const nodes = ['small', 'large', 'elite', 'chest', 'event', 'camp', 'shop', 'boss']
function validRun(r: Run) {
  if (
    !primitives(model, r) ||
    (r.fusions !== undefined && !ints(r.fusions, recipes.length)) ||
    (r.festival !== undefined && (!r.festival || !idx(r.festival.id - 1, 65535) || !idx(r.festival.chance, 101))) ||
    (r.mutation !== undefined && !mutations.includes(r.mutation)) ||
    !phases.includes(r.phase) ||
    !alchemists.includes(r.hero) ||
    (r.boss !== null && !bosses.includes(r.boss)) ||
    r.order.length !== 8 ||
    !list(r.order, (b) => bosses.includes(b)) ||
    !r.deck.length ||
    !list(r.deck, piece) ||
    !ints(r.pool, firstSage) ||
    !r.pool.length ||
    r.items.length > potionSlots(r) ||
    (r.fuse !== undefined && !idx(r.fuse, fuseLength + 1)) ||
    [r.blooms, r.blasts, r.flowerHands, r.blastHands].some(n => n !== undefined && !nat(n)) ||
    !list(r.items, (p) => potions.includes(p)) ||
    !list(r.relics, (it) => !!it && idx(it.id, relics.length) && finite(it.charge) && finite(it.paid)) ||
    (r.relicSeats !== undefined && (!ints(r.relicSeats, slots(r)) ||
      r.relicSeats.length !== r.relics.length || r.relicSeats.some((seat, i) => i > 0 && seat <= r.relicSeats![i - 1]))) ||
    (r.brewed !== undefined && (!idx(r.brewed, 1 << recipes.length) ||
      recipes.some((_, i) => !!(r.brewed! & (1 << i)) && !paired(r, i)))) ||
    r.board.length !== 64 ||
    !list(r.board, (g) => g === null || (idx(g.element, 5) && finite(g.born) && finite(g.piece))) ||
    !list(r.tray, (t) => t === null || (piece(t) && idx(t.spin, 4))) ||
    r.tray.length > 3 ||
    ((r.phase === 'play' || r.phase === 'intro') && !r.tray.some(Boolean)) ||
    !list(
      r.shop,
      (o) =>
        !!o &&
        finite(o.cost) &&
        (o.kind === 'relic'
          ? idx(o.id, firstSage)
          : o.kind === 'potion'
            ? idx(o.id, potions.length)
            : o.kind === 'enchant'
              ? idx(o.id, enchants.length)
              : o.kind === 'remove' || (o.kind === 'add' && !!o.piece && piece(o.piece))),
    ) ||
    !ints(r.owned, relics.length) ||
    !Number.isSafeInteger(r.round) ||
    r.round < 0 ||
    !primitives(model.previousEndless, r.previousEndless) ||
    !idx(r.heat, 11) ||
    !idx(r.picky, 4) ||
    (r.daily !== '' && !dayString(r.daily))
  )
    return false
  const route = r.route
  if (
    route.rows.length !== 3 ||
    !route.rows.every((row, i) => row.length === (i === 2 ? 1 : 3) && list(row, (k) => nodes.includes(k))) ||
    !list(route.path, (col) => idx(col, 3)) ||
    route.path.length > 3 ||
    route.path[2] > 0 ||
    (r.phase === 'route' && route.path.length === 3) ||
    !ints(route.gifts, firstSage) ||
    !enchants.includes(route.enchant) ||
    (r.phase === 'event' && !idx(route.event, 15))
  )
    return false
  if (
    route.finds &&
    (!ints(route.finds.relics, relics.length) ||
      !list(route.finds.pieces, id => r.deck.some(p => p.id === id)) ||
      (route.finds.potion && !potions.includes(route.finds.potion)))
  )
    return false
  const h = r.bestHand,
    a = r.last
  const lines = (value: number[][]) => list(value, (line) => ints(line, 64))
  return (
    (!h ||
      (h.board.length === 64 &&
        list(h.board, (v) => idx(v + 1, 6)) &&
        ints(h.drop, 64) &&
        (!h.growth || (h.growth.length === 64 && ints(h.growth, 4))) &&
        (h.blast === undefined || idx(h.blast, 64)) &&
        (!h.removed || ints(h.removed, 64)) &&
        lines(h.lines) &&
        [h.score, h.chips, h.mult].every(finite))) &&
    (!a ||
      (lines(a.lines) &&
        ints(a.drop, 64) &&
        ints(a.removed, 64) &&
        ints(a.triggers, relics.length) &&
        [a.chips, a.score, a.mult].every(finite) &&
        (!a.trace ||
          list(a.trace, (v) => idx(v.id + 1, relics.length + 1) && finite(v.mult) && finite(v.chips)))))
  )
}
const boardCode = (s: string) => typeof s === 'string' && /^[\u0030-\u0137]{64}$/.test(s)
const nat = (n: number) => Number.isSafeInteger(n) && n >= 0
const boardEvent = (e: BoardEvent) => !!e && nat(e.at) && nat(e.score) && boardCode(e.before) && boardCode(e.after) &&
  (e.blast === undefined || idx(e.blast, 64)) && idx(e.tile, 66) && ints(e.drop, 64) && ints(e.removed, 64)
function clip(c: Highlight) {
  return !!c && (c.hero === undefined || idx(c.hero, alchemists.length)) && nat(c.round) && nat(c.at) && typeof c.legend === 'boolean' &&
    Array.isArray(c.events) && c.events.length <= 33 && list(c.events, boardEvent) &&
    idx(c.focus, c.events.length) && c.events[c.focus].at === c.at && c.events[c.focus].tile > 0 &&
    [c.chips, c.mult, c.combo].every(finite) && ints(c.triggers, relics.length)
}
function replay(log: ReplayLog) {
  return !!log && nat(log.round) && (log.shownRound === undefined || nat(log.shownRound)) &&
    Array.isArray(log.recent) && log.recent.length <= 17 && list(log.recent, boardEvent) &&
    (!log.earlier || (Array.isArray(log.earlier) && log.earlier.length <= 23 && list(log.earlier, clip))) &&
    (!log.best || clip(log.best)) && (!log.legend || clip(log.legend))
}
function inspect(raw: string, day: string, trialAt: (id: number) => Trial | undefined): Save {
  const obj = JSON.parse(raw)
  if (
    !obj?.profile ||
    obj.version > SAVE_VERSION ||
    (obj.version >= 4 && (!obj.profile.stats || !obj.profile.settings || !Array.isArray(obj.profile.heroes)))
  )
    throw Error('Invalid save')
  const s = decodeSave(raw, day),
    m = s.modes
  if (
    !profile(s.profile) ||
    !primitives(reference, s) ||
    !primitives(reference.visits, s.visits) ||
    (s.run && !validRun(s.run)) ||
    (s.undo && !validRun(s.undo)) ||
    (s.undoProfile && !profile(s.undoProfile)) ||
    (s.prior && !primitives(reference.profile.stats, s.prior)) ||
    !list(s.unlocks, (v) => typeof v === 'string' && /^[ah]\d+$/.test(v)) ||
    !ints(s.pendingHeroReveals, alchemists.length) ||
    !m ||
    m.stars.length !== reference.modes.stars.length ||
    !ints(m.stars, 4) ||
    !idx(m.hints.used, 4) ||
    !(m.hints.day === '' || dayString(m.hints.day)) ||
    (m.zen && (!validRun(m.zen) || m.zen.phase !== 'play' || !m.zen.tray.some(Boolean)))
  )
    throw Error('Invalid save')
  // A damaged optional film should never cost the player their adventure.
  const validLink = (token: string) => {
    try { decodeChallenge(token); return true } catch { return false }
  }
  const book = s.challenges
  if (!book || !Array.isArray(book.entries)) s.challenges = { entries: [] }
  else {
    if (typeof book.name !== 'string' || book.name !== cleanName(book.name)) delete book.name
    book.entries = book.entries.filter(e => e && typeof e.sent === 'boolean' && typeof e.unread === 'boolean' &&
      validLink(e.token) && (e.mine === undefined || nat(e.mine)) && (!e.rival || validLink(e.rival))).slice(0, 30)
  }
  for (const r of [s.run, s.undo]) {
    if (r?.opponent && !validLink(r.opponent)) delete r.opponent
    if (r?.ranking && (!['daily', 'weekly'].includes(r.ranking.board) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.ranking.key) || !Array.isArray(r.ranking.actions) ||
      r.ranking.actions.length > maxRankActions + 1 || r.ranking.actions.some(action => !nat(action) || action > 0xfffffff)))
      delete r.ranking
    if (r?.deal && (!nat(r.deal.version) || !nat(r.deal.draw) || !r.deal.scores ||
      !Object.entries(r.deal.scores).every(([k,v]) => String(Number(k)) === k && nat(Number(k)) && nat(v)))) delete r.deal
  }
  if (m.trial?.opponent && !validLink(m.trial.opponent)) delete m.trial.opponent
  for (const run of [s.run, s.undo]) if (run?.replay && !replay(run.replay)) delete run.replay
  if (s.lastReplay && !clip(s.lastReplay)) delete s.lastReplay
  if (m.trial) {
    const a = m.trial,
      t = trialAt(a.id)
    if (
      !t ||
      a.id !== t.id ||
      a.moves.length > t.thresholds[2] ||
      !ints(a.moves, t.pattern.length)
    )
      throw Error('Invalid trial')
    const r = replayTrial(t, a.moves)
    if (a.hint !== undefined && (!idx(a.hint, t.pattern.length) || r.phase !== 'play'))
      throw Error('Invalid hint')
  }
  return s
}

export class Journal {
  issue?: Issue
  private protectedMain = false
  private observed: string | null = null
  private lastGood: string | null = null
  constructor(
    private store: () => Store,
    private today: () => string,
    private trialAt: (id: number) => Trial | undefined,
  ) {}
  load(): Save {
    const day = this.today()
    let raw: string | null
    try {
      raw = this.store().getItem(saveKey)
      this.observed = raw
      this.protectedMain = false
      this.lastGood = null
      this.issue = undefined
    } catch {
      this.issue = 'saveFail'
      return fresh(day)
    }
    if (raw !== null) {
      try {
        if (JSON.parse(raw)?.version > SAVE_VERSION) {
          this.protectedMain = true
          this.issue = 'newerSave'
          return this.backup() ?? fresh(day)
        }
        const save = inspect(raw, day, this.trialAt)
        this.lastGood = raw
        return save
      } catch (error) {
        if (error instanceof TrialRulesPending) throw error
        this.issue = 'corruptSave'
      }
    }
    const previous = this.backup()
    if (previous) this.issue = 'recovered'
    return previous ?? fresh(day)
  }
  backup() {
    try {
      const raw = this.store().getItem(backupKey)
      return raw === null ? null : inspect(raw, this.today(), this.trialAt)
    } catch (error) {
      if (error instanceof TrialRulesPending) throw error
      return null
    }
  }
  write(s: Save) {
    if (this.protectedMain) return false
    try {
      const next = encode(s),
        storage = this.store(),
        current = storage.getItem(saveKey)
      if (current === next) {
        this.observed = this.lastGood = current
        return true
      }
      if (current && current !== this.lastGood) {
        // Another tab may have saved or upgraded since this one opened.
        try {
          if (JSON.parse(current)?.version > SAVE_VERSION) {
            this.protectedMain = true
            this.issue = 'newerSave'
            return false
          }
          inspect(current, this.today(), this.trialAt)
          if (current === this.observed) this.lastGood = current
        } catch (error) {
          if (error instanceof TrialRulesPending) throw error
          this.lastGood = null
        }
      }
      if (current !== this.observed) {
        this.issue = 'staleSave'
        return false
      }
      if (current && current === this.lastGood) storage.setItem(backupKey, current)
      storage.setItem(saveKey, next)
      this.observed = this.lastGood = next
      return true
    } catch (error) {
      if (error instanceof TrialRulesPending) throw error
      this.issue = 'saveFail'
      return false
    }
  }
  restore() {
    const s = this.backup()
    if (!s) return null
    try {
      const raw = encode(s)
      this.store().setItem(saveKey, raw)
      this.observed = this.lastGood = raw
      this.protectedMain = false
      this.issue = undefined
      return s
    } catch {
      this.issue = 'saveFail'
      return null
    }
  }
}
