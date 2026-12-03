import { weekKey } from '../core/calendar'
import { acceptsSubmission, rankToken, weeklyRun } from '../core/leaderboardReplay'
import { dayKey, type Run } from '../core/model'
import { RANK_VERSION, type BoardKind } from '../core/ranking'
import { nickname, nicknameCount, rankWords } from '../i18n/leaderboard'
import { figure as heroArt } from '../render/alchemists'
import { icon } from '../render/icons'
import type { RankRequest, StoredRank } from '../server/leaderboardStore'
import { fmt, lng, tr } from './common'
import { control, esc } from './controls'
import './leaderboard.css'

type Row = StoredRank & { names: [string, string] }
type RankData = { enabled: true; mine: Row | null; top: Row[]; nearby: Row[]; total: number }
type State = { device: string; name: number; seen?: boolean; queue: RankRequest[] }
export const stateKey = 'blockalchemy-rank'
const api = '/api/leaderboard'
const freshName = () => crypto.getRandomValues(new Uint32Array(1))[0] % nicknameCount
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey) ?? 'null') as State | null
    if (saved?.device && Number.isInteger(saved.name) && saved.name >= 0 && saved.name < nicknameCount &&
        Array.isArray(saved.queue)) return saved
  } catch { /* storage may be unavailable */ }
  return { device: crypto.randomUUID(), name: freshName(), queue: [] }
}
const state = load()
const persist = () => { try { localStorage.setItem(stateKey, JSON.stringify(state)) } catch { /* in-memory fallback */ } }
const words = (key: keyof typeof rankWords) => rankWords[key][lng]
const currentKey = (kind: BoardKind) => kind === 'daily' ? dayKey() : weekKey()
const id = (kind: BoardKind, key: string) => kind + ':' + key
const cache = new Map<string, RankData>()
const reads = new Map<string, Promise<void>>()
const submitted = new WeakMap<Run, string>()
const renderedRank = new Map<string, number>()
let enabled: boolean | undefined
let active = false
let sending: Promise<void> | undefined
let deleting = false
let updateNeeded = false
let discarded = false
let retry: ReturnType<typeof setTimeout> | undefined
let redraw: () => void = () => {}
let view: { kind: BoardKind; key: string; run?: Run } | undefined
const canShow = () => enabled === true && navigator.onLine

export function watch(update: () => void) {
  redraw = update
  window.addEventListener('offline', redraw)
  window.addEventListener('online', () => {
    if (!active) return
    redraw()
    void probe()
    void flush()
  })
  if (state.seen || state.queue.length) void probe()
  window.addEventListener('storage', event => {
    if (event.key !== stateKey || !event.newValue) return
    const latest = load()
    if (latest.device === state.device) return
    Object.assign(state, latest)
    cache.clear()
    redraw()
  })
}

export async function probe(kind: BoardKind = 'daily', key = currentKey(kind), refresh = false) {
  active = true
  if (enabled === false || !navigator.onLine) return
  const tag = id(kind, key)
  if (cache.has(tag) && !refresh) return
  if (!reads.has(tag)) reads.set(tag, read(kind, key).finally(() => reads.delete(tag)))
  await reads.get(tag)
}

async function read(kind: BoardKind, key: string) {
  try {
    const device = state.device
    const params = new URLSearchParams({ board: kind, key, device })
    const response = await fetch(api + '?' + params, { cache: 'no-store', signal: AbortSignal.timeout(5500) })
    const data = await response.json()
    if (device !== state.device || deleting) return
    if (response.status === 503 && data.enabled === false) {
      enabled = false
      delete state.seen
      state.queue = []
      try { localStorage.removeItem(stateKey) } catch { /* storage may be unavailable */ }
    } else if (response.ok && data.enabled === true && enabled !== false) {
      enabled = true
      state.seen = true
      const tag = id(kind, key)
      cache.set(tag, { ...data, top: cache.get(tag)?.top ?? [] })
      persist()
      void flush()
    }
  } catch { /* while offline the queue remains local */ }
  redraw()
}

function flush() {
  if (sending || deleting || updateNeeded || !canShow()) return
  sending = sendQueue().finally(() => { sending = undefined; redraw() })
}

async function sendQueue() {
  try {
    while (state.queue.length && canShow() && !deleting) {
      const item = state.queue[0]
      if (item.version !== RANK_VERSION || item.device !== state.device) {
        discarded = true
        state.queue.shift()
        persist()
        continue
      }
      if (acceptsSubmission(item.board, item.key, Date.now())) {
        let response: Response
        try {
          response = await fetch(api, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
            body: JSON.stringify(item), signal: AbortSignal.timeout(9000),
          })
        } catch {
          // A network failure without an offline event can occur on a captive portal.
          break
        }
        if (response.status === 503) {
          enabled = false
          delete state.seen
          state.queue = []
          try { localStorage.removeItem(stateKey) } catch { /* storage may be unavailable */ }
          break
        }
        if (item.device !== state.device) continue
        if (response.status === 409) {
          const data = await response.json()
          if (data.code === 'rank-update-required') {
            updateNeeded = true
            if (item.version !== data.version) {
              state.queue = state.queue.filter(other => other.version === data.version)
              discarded = true
              persist()
            }
            void navigator.serviceWorker?.getRegistration().then(reg => reg?.update()).catch(() => {})
            break
          }
        }
        if (response.status === 429 && response.headers.has('Retry-After')) {
          clearTimeout(retry)
          retry = setTimeout(() => void flush(), (Number(response.headers.get('Retry-After')) || 60) * 1000)
          break
        }
        if (response.status >= 500) break
        if (response.ok) {
          const { mine } = await response.json() as { mine: Row }
          if (item.device === state.device && !deleting) {
            const tag = id(item.board, item.key)
            const prior = cache.get(tag)
            cache.set(tag, { enabled: true, mine, total: Math.max(prior?.total ?? 0, mine.rank),
              top: prior?.top ?? [], nearby: [] })
          }
        }
      }
      state.queue = state.queue.filter(other => other !== item)
      persist()
      redraw()
    }
  } catch { /* keep the queued item if the service returns an incomplete response */ }
}

export function finish(run: Run) {
  if (enabled === false || submitted.has(run) || !run.ranking) return
  if (run.ranking.version !== RANK_VERSION || !Array.isArray(run.ranking.gaps) ||
      run.ranking.gaps.length !== run.ranking.actions.length) {
    discarded = true
    redraw()
    return
  }
  try {
    const token = rankToken(run)
    if (!token || !acceptsSubmission(run.ranking.board, run.ranking.key, Date.now())) return
    submitted.set(run, token)
    enqueue(run, token)
    void probe(run.ranking.board, run.ranking.key)
  } catch { /* an unusually long run keeps its local score */ }
}

function enqueue(run: Run, token: string) {
  const { board, key } = run.ranking!
  const previous = state.queue.find(item => item.device === state.device && item.token === token)
  if (deleting || previous?.name === state.name) return
  state.queue = state.queue.filter(item => item !== previous && acceptsSubmission(item.board, item.key, Date.now()))
  state.queue.push({ board, key, token, device: state.device, name: state.name, version: RANK_VERSION, gaps: run.ranking!.gaps!.slice() })
  state.queue = state.queue.slice(-20)
  persist()
  void flush()
}

export function open(kind: BoardKind, run?: Run) {
  const key = run?.ranking?.key ?? currentKey(kind)
  if (!canShow()) return false
  view = { kind, key, run }
  void loadBoard(kind, key)
  return true
}
async function loadBoard(kind: BoardKind, key: string) {
  await Promise.all([probe(kind, key, true), (async () => {
    try {
      const tag = id(kind, key), device = state.device
      const response = await fetch(api + '?' + new URLSearchParams({ board: kind, key, v: String(RANK_VERSION) }),
        { signal: AbortSignal.timeout(5500) })
      if (!response.ok || device !== state.device || deleting) return
      const data = await response.json() as RankData
      cache.set(tag, { ...data, mine: cache.get(tag)?.mine ?? null, nearby: cache.get(tag)?.nearby ?? [] })
    } catch { /* a personal snapshot may still be available */ }
  })()])
  redraw()
}
export function shuffle(run?: Run) {
  state.name = (state.name + 1 + freshName() % (nicknameCount - 1)) % nicknameCount
  persist()
  const token = run && submitted.get(run)
  if (run && token) enqueue(run, token)
  redraw()
}

const medal = (rank: number) => rank <= 3 ? '<span class="rank-medal rank-medal-' + rank +
  '"><svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true">' +
  '<path d="m5 2 4 9h6l4-9h-4l-3 6-3-6z" fill="#8a5262" stroke="currentColor"/>' +
  '<circle cx="12" cy="15.5" r="6" fill="currentColor"/><path d="m12 11 1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4Z" fill="#443326"/></svg></span>' : ''
const rankLabel = (rank: number) => '#' + fmt(rank)
export function mountHome(root: HTMLElement) {
  const card = root.querySelector<HTMLButtonElement>('.daily-card')
  if (!card) return
  const mine = canShow() ? cache.get(id('daily', currentKey('daily')))?.mine : undefined
  const badge = card.querySelector('.rank-home-badge')
  const base = card.dataset.dailyLabel ?? card.getAttribute('aria-label') ?? tr('daily')
  if (!mine) {
    if (badge) {
      badge.remove()
      card.setAttribute('aria-label', base)
      card.title = base
    }
    return
  }
  const label = rankLabel(mine.rank)
  if (badge?.textContent === label) return
  badge?.remove()
  card.dataset.dailyLabel = base
  card.insertAdjacentHTML('beforeend', '<small class="rank-home-badge" aria-hidden="true">' + label + '</small>')
  card.setAttribute('aria-label', base + ' · ' + words('ownRow') + ' ' + label)
  card.title = card.getAttribute('aria-label')!
}

export function dailyActions() {
  if (!canShow()) return ''
  return control('rankDailyPlay', icon('play', 20) + tr('dailyShort'), tr('daily'), 'primary') +
    control('rankDaily', icon('award', 20) + words('daily'), words('daily'), 'btn')
}

export function weekActions() {
  return canShow() ? control('rankWeekPlay', icon('play', 20) + '<b>' + words('playWeek') + '</b>', words('playWeek'), 'primary rank-week-play') +
    control('rankWeekly', icon('award', 24), words('weekly'), 'iconbtn rank-week-link') : ''
}
export function startWeek(retryKey?: string) {
  if (!retryKey && !canShow()) return
  const key = retryKey ?? currentKey('weekly')
  const run = weeklyRun(key)
  run.ranking = { board: 'weekly', key, actions: [], version: RANK_VERSION, gaps: [] }
  return run
}

export function mountResult(root: HTMLElement, run: Run, reduced: boolean) {
  const previous = root.querySelector<HTMLElement>('.rank-result')
  if (!canShow() || !run.ranking || run.endless) {
    previous?.remove()
    return
  }
  const { board, key } = run.ranking
  const tag = id(board, key)
  const data = cache.get(tag)
  const mine = data?.mine
  const pending = state.queue.some(item => item.board === board && item.key === key)
  if (!mine && !pending) {
    previous?.remove()
    return
  }
  const percentile = mine ? Math.max(1, Math.ceil(100 * mine.rank / (data?.total || 1))) : 100
  const top = data?.nearby.length ? words('top').replace('{n}', String(percentile)) : ''
  const signature = [tag, mine?.rank, percentile, pending, lng].join('/')
  if (previous?.dataset.result === signature) return
  previous?.remove()
  const panel = document.createElement('section')
  panel.className = 'rank-result'
  panel.dataset.result = signature
  const link = mine
    ? medal(mine.rank) + '<strong class="rank-number">' + rankLabel(mine.rank) + '</strong>' +
      (top ? '<span class="rank-ring" style="--percent:' + percentile + '%">' + top + '</span>' : '')
    : icon('award', 25)
  panel.innerHTML = control(board === 'daily' ? 'rankDaily' : 'rankWeekly', link,
    words(board) + (mine ? ' ' + rankLabel(mine.rank) + ' · ' + top : ''), 'rank-result-link') +
    '<span class="rank-cloud" role="img" aria-label="' + words(pending ? 'pending' : 'synced') + '">' +
    icon(pending ? 'cloud' : 'check', 19) + '</span>'
  root.querySelector('.result-print > h1')?.after(panel)
  if (!mine) return
  const before = renderedRank.get(tag)
  renderedRank.set(tag, mine.rank)
  if (reduced || !before || before <= mine.rank) return
  const rank = panel.querySelector('.rank-number')!
  const start = performance.now()
  function roll(now: number) {
    if (!rank.isConnected || !mine) return
    const t = Math.min(1, (now - start) / 650)
    rank.textContent = rankLabel(Math.round(mine.rank + (before! - mine.rank) * (1 - t) ** 3))
    if (t < 1) requestAnimationFrame(roll)
  }
  requestAnimationFrame(roll)
}

export function boardView() {
  if (!view || !canShow()) return ''
  const { kind, key, run } = view
  const data = cache.get(id(kind, key))
  const { mine, top = [], nearby = [] } = data ?? {}
  const personal = new Map(nearby.map(row => [row.rank, row]))
  const rows = [...top.map(row => personal.get(row.rank) ?? row), ...nearby.filter(row => row.rank > top.length)]
  const entry = (row: Row) =>
    '<li class="rank-entry' + (row.rank === mine?.rank ? ' rank-own' : '') + '"' +
    (row.rank === mine?.rank ? ' aria-current="true" tabindex="-1"' : '') + '>' +
    '<span class="rank-place">' + medal(row.rank) + '<b>' + rankLabel(row.rank) + '</b></span>' +
    '<span class="rank-avatar" aria-hidden="true">' + heroArt(row.hero, 37) + '</span>' +
    '<span class="rank-name">' + esc(row.names[lng]) + '</span><b class="rank-score">' + fmt(row.score) + '</b></li>'
  const name = run && submitted.has(run)
    ? '<div class="rank-identity"><span aria-label="' + words('nickname') + '">' + nickname(state.name, lng) + '</span>' +
       control('rankShuffle', icon('dice', 22), words('shuffle'), 'iconbtn') + '</div>'
    : ''
  return '<header class="bar rank-header">' + control('back', icon('back'), tr('back'), 'iconbtn') +
    '<h2>' + words(kind) + '</h2>' + (mine ? control('rankMe', icon('target'), words('ownRow'), 'iconbtn') : '<span></span>') +
    '</header><main class="rank-board"><div class="rank-caption"><time datetime="' + key + '">' + key + '</time>' +
    (data ? '<span>' + icon('flask', 16) + fmt(data.total) + '</span>' : '') +
    '</div>' + name + (rows.length ? '<ol class="rank-list">' + rows.map(entry).join('') + '</ol>' :
    (data ? '<div class="rank-empty">' + icon('award', 36) + words('empty') + '</div>' : '')) + '</main>'
}

export const updateRequired = () => updateNeeded
export function mountUpdate(root: Element) {
  const previous = root.querySelector('.rank-update')
  if (updateNeeded) {
    if (previous?.matches('button')) return
    previous?.remove()
    root.insertAdjacentHTML('beforeend', control('update', icon('rotate', 20), words('update'), 'pill rank-update'))
  } else if (discarded && !previous) root.insertAdjacentHTML('beforeend', '<span class="pill rank-update" role="status" title="' +
    words('discarded') + '" aria-label="' + words('discarded') + '">' + icon('cloud', 19) + icon('x', 14) + '</span>')
}
export function deleteButton() {
  return enabled === true ? control('rankDelete', trash() + words('delete'), words('delete'), 'btn rank-delete') : ''
}
const trash = () => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
  '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 9v8m4-8v8"/></svg>'
export function deleteDialog() {
  return { title: words('delete'), body: '<p>' + words('deleteConfirm') + '</p>',
    action: control('rankDeleteConfirm', trash() + words('delete'), words('delete'), 'btn') }
}
export async function erase(run?: Run, undo?: Run) {
  if (deleting) return
  deleting = true
  const device = state.device
  try {
    await sending
    const response = await fetch(api, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify({ device }), signal: AbortSignal.timeout(9000),
    })
    if (!response.ok || !(await response.json()).deleted) return words('deleteFailed')
    if (state.device === device) Object.assign(state, { device: crypto.randomUUID(), name: freshName(), queue: [] })
    if (run) delete run.ranking
    if (undo) delete undo.ranking
    cache.clear()
    renderedRank.clear()
    persist()
    return words('deleted')
  } catch { return words('deleteFailed') }
  finally { deleting = false; redraw() }
}
