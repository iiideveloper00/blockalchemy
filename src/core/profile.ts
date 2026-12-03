import { endingTitle } from './replay'
import { freshSky, equipLook, rollSeason, earnLight, markSky, type Sky } from './progression'
import { basePool, level } from './game'
import { chart, nodeKind } from './route'
import { freshModes, type Modes } from './modes'
import { alchemists, bosses, dailyHeroes, dayKey, enchants, hash, type Run, type NodeKind } from './model'
import { freshWorkshop, unlockFurnishings } from './workshop'
import { firstSage, recipes } from './fusion'
export type Settings = {
  language: 'zh' | 'en'
  speed: 1 | 2 | 4
  music: number
  sound: number
  vibration: 'off' | 'weak' | 'strong'
  leftHand: boolean
  largeText: boolean
  highContrast: boolean
  colors: 'standard' | 'redGreen' | 'blueYellow'
  reducedMotion: boolean
  marks: boolean
}
export type Stats = {
  blooms: number
  blasts: number
  flowerHands: number
  blastHands: number
  runs: number
  wins: number
  level: number
  best: number
  combo: number
  lines: number
  placed: number
  gold: number
  pure: number
  clears: number
  spent: number
  multi: number
  potions: number
}
export type Daily = { day: string; progress: number[]; claimed: boolean[]; best: number; played: boolean }
export type Tip = 'shop' | 'boss' | 'potion' | 'hud' | 'route'
export type Profile = {
  recipes: number[]
  equipped: number[]
  fusionTip: number
  workshop: import('./workshop').Workshop
  festivals: Record<number, import('./events/festival').Ledger>
  sky: Sky
  preferredHero?: number
  sand: number
  seals: number[]
  mastery: number[]
  titles: number[]
  endless: { floor: number; score: number }
  heat: number
  theme: number
  themes: number[]
  tutorial: boolean
  tips: Tip[]
  login: { day: string; streak: number }
  stats: Stats
  settings: Settings
  heroes: number[]
  achievements: number[]
  seen: number[][]
  daily: Daily
}
export const SAVE_VERSION = 9
export type Save = {
  challenges: import('./challenge').ChallengeBook
  lastReplay?: import('./replay').Highlight
  visits: { opens: number; lastActive: number; firstLayer: boolean; dismissedAt: number; awaitingFirstMap: boolean }
  modes: Modes
  version: typeof SAVE_VERSION
  recordAtStart: number
  profile: Profile
  run: Run | null
  undo: Run | null
  undoProfile: Profile | null
  awarded: boolean
  sandEarned: number
  unlocks: string[]
  pendingHeroReveals: number[]
  prior: Stats | null
}
export function lastHighlight(s: Save) {
  const r = s.run
  return r && (r.phase === 'won' || r.phase === 'lost') ? r.replay?.best : s.lastReplay
}
export const statAchievementRules: [keyof Stats, number][] = [
  ['placed', 1],
  ['lines', 1],
  ['combo', 3],
  ['clears', 1],
  ['level', 2],
  ['gold', 30],
  ['lines', 30],
  ['pure', 1],
  ['multi', 2],
  ['potions', 1],
  ['best', 1000],
  ['level', 4],
  ['spent', 50],
  ['combo', 7],
  ['lines', 100],
  ['pure', 10],
  ['level', 6],
  ['multi', 3],
  ['best', 10000],
  ['clears', 30],
  ['placed', 1000],
  ['level', 8],
  ['wins', 1],
  ['runs', 10],
  ['best', 50000],
  ['combo', 12],
  ['wins', 5],
  ['blooms', 50],
  ['flowerHands', 5],
  ['blasts', 15],
  ['blastHands', 3],
]
export const achievementRules: [keyof Stats | 'recipes', number][] = [
  ...statAchievementRules,
  ['recipes', 1],
  ['recipes', 6],
  ['recipes', recipes.length],
]
export const sageTitle = 13
export const gardenerUnlock = 330
export const sapperUnlock = 165
function unlockHero(p: Profile, id: number, save?: Save) {
  if (p.heroes.includes(id)) return
  p.heroes.push(id)
  save?.unlocks.push('h' + id)
  save?.pendingHeroReveals.push(id)
}
function unlockNewHeroes(p: Profile, save?: Save) {
  if (p.stats.placed >= gardenerUnlock) unlockHero(p, 8, save)
  if (p.stats.lines >= sapperUnlock) unlockHero(p, 9, save)
}
const blankStats = (): Stats => ({
  blooms: 0,
  blasts: 0,
  flowerHands: 0,
  blastHands: 0,
  runs: 0,
  wins: 0,
  level: 0,
  best: 0,
  combo: 0,
  lines: 0,
  placed: 0,
  gold: 0,
  pure: 0,
  clears: 0,
  spent: 0,
  multi: 0,
  potions: 0,
})
export function today(day = dayKey()): Daily {
  return { day, progress: [0, 0, 0], claimed: [false, false, false], best: 0, played: false }
}
export function fresh(day = dayKey()): Save {
  return {
    challenges: { entries: [] },
    visits: { opens: 0, lastActive: 0, firstLayer: false, dismissedAt: 0, awaitingFirstMap: false },
    modes: freshModes(),
    version: SAVE_VERSION,
    recordAtStart: 0,
    run: null,
    undo: null,
    undoProfile: null,
    prior: null,
    awarded: false,
    sandEarned: 0,
    unlocks: [],
    pendingHeroReveals: [],
    profile: {
      recipes: [],
      equipped: [],
      fusionTip: 0,
      workshop: freshWorkshop(),
      festivals: {},
      sky: freshSky(day),
      sand: 0,
      seals: alchemists.map(() => 0),
      mastery: alchemists.map(() => 0),
      titles: [],
      endless: { floor: 0, score: 0 },
      heat: 0,
      theme: 0,
      themes: [0],
      tutorial: false,
      tips: [],
      login: { day: '', streak: 0 },
      stats: blankStats(),
      settings: {
        language: 'zh',
        speed: 1,
        music: 0.22,
        sound: 0.65,
        vibration: 'strong',
        leftHand: false,
        largeText: false,
        highContrast: false,
        colors: 'standard',
        reducedMotion: false,
        marks: true,
      },
      heroes: [0, 1],
      achievements: [],
      seen: [[], [], [], [0, 1]],
      daily: today(day),
    },
  }
}
export function decodeSave(raw: string, day = dayKey()): Save {
  const base = fresh(day)
  const old = JSON.parse(raw)
  if (!old || !Number.isInteger(old.version) || old.version < 1 || old.version > SAVE_VERSION) throw Error('Unsupported version')
  const p = old.profile ?? {}
  type StoredSettings = Partial<Omit<Settings,'vibration'>> & { vibration?: boolean | Settings['vibration'] }
  function settings(saved?: StoredSettings): Settings {
    const { vibration = base.profile.settings.vibration, ...rest } = saved ?? {}
    return { ...base.profile.settings, ...rest,
      vibration: typeof vibration === 'boolean' ? (vibration ? 'strong' : 'off') : vibration }
  }
  const save = {
    ...base,
    ...old,
    visits: { ...base.visits, ...old.visits },
    version: SAVE_VERSION,
    recordAtStart: old.recordAtStart ?? p.stats?.best ?? 0,
    profile: {
      ...base.profile,
      ...p,
      settings: settings(p.settings),
      stats: { ...base.profile.stats, ...p.stats },
    },
  } as Save
  if (old.version < 5 && save.modes?.stars?.length === 60) save.modes.stars.push(...Array(30).fill(0))
  if (!save.profile.heroes.includes(save.profile.preferredHero ?? 0)) save.profile.preferredHero = 0
  if (!Array.isArray(save.profile.seen) || save.profile.seen.length !== 4)
    save.profile.seen = base.profile.seen
  if (
    save.run &&
    (!Array.isArray(save.run.board) ||
      save.run.board.length !== 64 ||
      !save.run.tray ||
      !alchemists.includes(save.run.hero))
  )
    throw Error('Invalid board')
  if (!save.run) save.undo = null
  for (const r of [save.run, save.undo]) {
    if (r) {
      if (!r.route) {
        r.route = chart(r.seed, level(r))
        for (let depth = 0; depth <= r.round % 3; depth++) {
          const kind: NodeKind = (['small', 'large', 'boss'] as const)[depth]
          const i = r.route.rows[depth].indexOf(kind)
          const col = i >= 0 ? i : 1
          r.route.rows[depth][col] = kind
          r.route.path.push(col)
        }
        r.pool = [...new Set([...r.pool, ...basePool])]
        if (r.round < 21) r.order[7] = r.seed % 2 ? 'leviathan' : 'eclipse'
      }
      r.cellBonus ??= 0
      r.nextSteps ??= 0
      r.lastElement ??= -1
      r.eliteWins ??= 0
      r.eventsDone ??= 0
      r.xpAwarded ??= 0
      r.endlessBase ??= r.endless ? r.target / 1.5 ** (r.round - 23) : 0
      r.endlessEntry ??= r.endless ? r.total - r.score : 0
      r.previousEndless ??= { floor: 0, score: 0 }
      r.firstRun ??= false
      r.bestHand ??= null
      if (!r.deal) {
        const combat = r.endless || ['intro', 'play', 'won', 'lost'].includes(r.phase) ||
          ['small', 'large', 'elite', 'boss'].includes(nodeKind(r) ?? '')
        r.deal = { version: 0, draw: 0, scores: combat ? { [r.round]: r.score } : {} }
        if (r.round < 3 && r.route.path.length) r.deal.opening = r.route.path[0]
      }
      if (old.version < 3 && r.boss === 'picky' && r.last?.lines.length && r.last.score === 0) r.last.mult = 0
    }
  }
  if (save.undoProfile) {
    if (old.version < 9) {
      save.undoProfile.recipes = []
      save.undoProfile.equipped = []
      save.undoProfile.fusionTip = 0
    }
    if (old.version < 7) save.undoProfile.workshop = freshWorkshop()
    save.undoProfile.festivals ??= {}
    save.undoProfile.sky ??= freshSky(day)
    save.undoProfile.settings = settings(save.undoProfile.settings)
    save.undoProfile.daily.played ??=
      !!save.undoProfile.daily.best || save.undo?.daily === save.undoProfile.daily.day
    save.undoProfile.seals ??= alchemists.map(() => 0)
    save.undoProfile.mastery ??= alchemists.map(() => 0)
    save.undoProfile.titles ??= []
    save.undoProfile.endless ??= { floor: 0, score: 0 }
    save.undoProfile.tips ??= []
    save.undoProfile.login ??= { day: '', streak: 0 }
  }
  if (old.version < 9) {
    if (Array.isArray(save.run?.owned)) save.profile.equipped = [...new Set(save.run.owned.filter(id => id < firstSage))]
    if (save.undoProfile && Array.isArray(save.undo?.owned))
      save.undoProfile.equipped = [...new Set(save.undo.owned.filter(id => id < firstSage))]
  }
  if (!save.profile.daily?.day || save.profile.daily.day < day) save.profile.daily = today(day)
  else save.profile.daily.played ??= !!save.profile.daily.best || save.run?.daily === day
  for (const profile of [save.profile, save.undoProfile]) {
    if (profile && old.version < 8) {
      profile.stats = { ...blankStats(), ...profile.stats }
      for (const key of ['seals', 'mastery'] as const)
        if (profile[key]?.length === dailyHeroes.length) profile[key].push(0, 0)
      unlockNewHeroes(profile, profile === save.profile ? save : undefined)
    }
    if (profile?.stats.wins && !profile.sky.titles.includes(endingTitle)) profile.sky.titles.push(endingTitle)
  }
  if (save.prior && old.version < 8) save.prior = { ...blankStats(), ...save.prior }
  if (old.version < 7) {
    unlockFurnishings(save.profile, save.run?.phase === 'won' && !save.run.daily ? save.run.heat : undefined)
    if (save.undoProfile) unlockFurnishings(save.undoProfile)
  }
  return save
}
export function migrate(raw: string | null, day = dayKey()): Save {
  try {
    return raw ? decodeSave(raw, day) : fresh(day)
  } catch {
    return fresh(day)
  }
}
export const encode = (s: Save) => JSON.stringify(s)
export const loginRewards = [1, 2, 3, 4, 5, 6, 15]
export function visit(s: Save, day = dayKey()) {
  const p = s.profile
  rollSeason(p.sky, day)
  if (s.undoProfile) rollSeason(s.undoProfile.sky, day)
  if (p.daily.day < day) p.daily = today(day)
  if (day <= p.login.day) return 0
  const consecutive = Date.parse(day) - Date.parse(p.login.day) === 86400000
  p.login = { day, streak: consecutive ? p.login.streak + 1 : 1 }
  const reward = loginRewards[(p.login.streak - 1) % 7]
  p.sand += reward
  unlockFurnishings(p)
  if (s.undoProfile) {
    s.undoProfile.sand += reward
    s.undoProfile.login = { ...p.login }
    if (s.undoProfile.daily.day !== day) s.undoProfile.daily = today(day)
    unlockFurnishings(s.undoProfile)
  }
  return reward
}
export const codexTotals = [firstSage, enchants.length, bosses.length, alchemists.length]
export const masteryThresholds = [0, 4, 10, 18, 28, 40, 54, 70, 88, 108]
export const masteryLevel = (xp: number) => masteryThresholds.filter((n) => xp >= n).length
export const endlessFloor = (r: Run) => Math.max(0, level(r) - 8)
export const endlessScore = (r: Run) => Math.max(0, r.total - r.endlessEntry)
export function seen(p: Profile, group: number, id: number) {
  if (id < 0 || id >= codexTotals[group]) return
  if (!p.seen[group].includes(id)) p.seen[group].push(id)
  if (p.seen[group].length === codexTotals[group] && !p.titles.includes(group)) {
    p.titles.push(group)
    p.sand += 20
  }
}
export const poolFor = (p: Profile) => [
  ...basePool,
  ...[6, 11, 17, 22].flatMap((a, i) => (p.achievements.includes(a) ? [38 + i] : [])),
]
export function discoverRecipe(s: Save, index: number) {
  const p = s.profile
  if (!recipes[index] || p.recipes.includes(index)) return false
  p.recipes.push(index)
  p.sand += 5
  achievementRules.forEach(([key, goal], id) => {
    if (key !== 'recipes' || p.recipes.length < goal || p.achievements.includes(id)) return
    p.achievements.push(id)
    s.unlocks.push('a' + id)
  })
  if (p.recipes.length === recipes.length) p.sky.titles.push(sageTitle)
  return true
}
export function missionGoals(day: string) {
  const h = hash(day)
  return [12 + (h % 7), 700 + (h % 4) * 150, 2 + (h % 2)]
}
export function metrics(r: Run): Stats {
  return {
    blooms: r.blooms ?? 0,
    blasts: r.blasts ?? 0,
    flowerHands: r.flowerHands ?? 0,
    blastHands: r.blastHands ?? 0,
    runs: 1,
    wins: r.endless || r.phase === 'won' ? 1 : 0,
    level: level(r),
    best: r.best,
    combo: r.maxCombo,
    lines: r.lines,
    placed: r.placements,
    gold: r.peakGold,
    pure: r.pure,
    clears: r.clears,
    spent: r.spent,
    multi: r.maxLines,
    potions: r.bottles,
  }
}
export function sync(s: Save, day = dayKey()) {
  const r = s.run,
    p = s.profile
  if (!r) return
  if (p.daily.day < day) p.daily = today(day)
  const prev = s.prior ?? blankStats(),
    a = p.stats,
    now = metrics(r)
  for (const key of Object.keys(now) as (keyof Stats)[]) {
    if (['level', 'best', 'combo', 'gold', 'multi'].includes(key)) a[key] = Math.max(a[key], now[key])
    else a[key] += Math.max(0, now[key] - prev[key])
  }
  earnLight(p.sky, Math.max(0, now.placed - prev.placed), Math.max(0, now.lines - prev.lines), r.mutation, day)
  if (r.mutation && now.clears > prev.clears) markSky(p.sky, r.mutation)
  const d = p.daily
  if (d.day === day) {
    d.progress[0] += Math.max(0, r.lines - prev.lines)
    if (r.placements > prev.placed) d.progress[1] = Math.max(d.progress[1], r.last?.score ?? 0)
    if (r.hero === 'smith' || r.daily) d.progress[2] = Math.max(d.progress[2], level(r))
  }
  if (r.daily === day && d.day === day) {
    d.played = true
    d.best = Math.max(d.best, r.total)
  }
  const cleared = Math.max(0, r.clears - prev.clears)
  if (r.clearPending && cleared) {
    // The old end-of-run purse included one grain per clear. Pay this share at the counter now.
    r.paidStageDust = (r.paidStageDust ?? 0) + cleared
    p.sand += cleared
    if (r.endless) s.sandEarned += cleared
  }
  s.prior = now
  statAchievementRules.forEach(([key, n], i) => {
    if (a[key] >= n && !p.achievements.includes(i)) {
      p.achievements.push(i)
      s.unlocks.push('a' + i)
    }
  })
  ;[
    a.gold >= 30,
    r.round >= 12 || (r.round === 11 && r.phase === 'shop') || now.wins > 0,
    a.best >= 10000,
    a.wins > 0,
    r.eliteWins >= 2,
    r.eventsDone >= 3,
  ].forEach((ok, i) => {
    if (ok) unlockHero(p, i + 2, s)
  })
  unlockNewHeroes(p, s)
  if (r.phase === 'won' && !s.awarded) {
    const first = !p.sky.titles.includes(endingTitle)
    r.ending = first ? 'first' : 'short'
    if (first) p.sky.titles.push(endingTitle)
  }
  if (r.phase === 'won' && !r.daily) p.heat = Math.max(p.heat, Math.min(10, r.heat + 1))
  if (r.endless) {
    if (!p.sky.titles.includes(endingTitle)) p.sky.titles.push(endingTitle)
    p.endless.floor = Math.max(p.endless.floor, endlessFloor(r))
    p.endless.score = Math.max(p.endless.score, endlessScore(r))
  }
  if (r.phase === 'won' || r.phase === 'lost') {
    const earned = level(r)
    p.mastery[alchemists.indexOf(r.hero)] += Math.max(0, earned - r.xpAwarded)
    r.xpAwarded = Math.max(earned, r.xpAwarded)
  }
  if ((r.phase === 'won' || r.phase === 'lost') && !s.awarded) {
    s.sandEarned = 2 + r.clears + (now.wins ? 12 : 0)
    p.sand += s.sandEarned - (r.paidStageDust ?? 0)
    s.awarded = true
  }
  unlockFurnishings(p, r.phase === 'won' && !r.daily ? r.heat : undefined)
}
export function claim(p: Profile, i: number, day = dayKey()) {
  const d = p.daily
  if (d.day !== day || !Number.isInteger(i) || i < 0 || i > 2 || d.claimed[i] || d.progress[i] < missionGoals(d.day)[i]) return false
  d.claimed[i] = true
  p.sand += 5
  return true
}
export function selectTheme(p: Profile, i: number) {
  return Number.isInteger(i) && i >= 0 && i < 8 && equipLook(p, 12 + i)
}
