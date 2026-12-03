import { createHmac } from 'node:crypto'
import { acceptsSubmission, boardExpiry, boardKey, rankPace, validBoardKey, verifyRank } from '../core/leaderboardReplay'
import { dayKey } from '../core/model'
import { RANK_VERSION } from '../core/ranking'
import { nickname, nicknameCount } from '../i18n/leaderboard'
import { redisStore, type LeaderboardStore, type RankRequest, type RankSnapshot, type StoredRank } from './leaderboardStore'

const maxBody = 12288
const dayMs = 86_400_000
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const json = (value: unknown, status = 200, headers?: Record<string, string>) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
const disabled = () => json({ enabled: false }, 503)
const reject = (status = 400) => json({ enabled: true }, status)
const publicRow = (r: StoredRank) => ({ ...r, names: [nickname(r.name, 0), nickname(r.name, 1)] })
const rankResponse = (ranks: RankSnapshot, shared: boolean) => json({
  enabled: true, total: ranks.total, mine: ranks.mine && publicRow(ranks.mine),
  top: ranks.top.map(publicRow), nearby: ranks.nearby.map(publicRow),
}, 200, shared ? { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } : undefined)

function target(board: unknown, key: unknown, device: unknown): board is RankRequest['board'] {
  return (board === 'daily' || board === 'weekly') && typeof key === 'string' && validBoardKey(board, key) &&
    (device === null || typeof device === 'string' && uuid.test(device))
}

async function payload(req: Request): Promise<unknown> {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') ?? '')) return
  const reader = req.body?.getReader()
  if (!reader) return
  const bytes = new Uint8Array(maxBody)
  let used = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    if (used + chunk.value.length > maxBody) {
      void reader.cancel().catch(() => {})
      throw new RangeError()
    }
    bytes.set(chunk.value, used)
    used += chunk.value.length
  }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used))) }
  catch { return }
}

function validPost(value: unknown): value is RankRequest {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 7) return false
  const { board, key, device, token, name } = value as RankRequest
  return typeof device === 'string' && target(board, key, device) && typeof token === 'string' && token.length > 0 &&
    Number.isInteger(name) && name >= 0 && name < nicknameCount
}

export function leaderboardHandler(store?: LeaderboardStore, secret = '', now = Date.now, deviceCap = 20) {
  // Bound replay attempts before the verified write reaches the shared limit.
  let replayMinute = -1
  const replayAttempts = new Map<string, number>()
  return async (req: Request, ip: string) => {
    if (!store) return disabled()
    const stamp = now()
    const boardId = (board: RankRequest['board'], key: string) => RANK_VERSION + ':' + board + ':' + key
    try {
      if (!['GET', 'POST', 'DELETE'].includes(req.method)) return json({ enabled: true }, 405, { Allow: 'GET, POST, DELETE' })
      const minute = Math.floor(stamp / 60_000)
      const day = dayKey(stamp)
      const expires = (Date.parse(day + 'T00:00:00+08:00') + dayMs) / 1000
      const dailySalt = createHmac('sha256', secret).update('rank/' + day).digest()
      const id = createHmac('sha256', dailySalt).update(ip).digest('hex')
      const limited = () => json({ enabled: true, code: 'rate-limit' }, 429,
        { 'Retry-After': String(60 - Math.floor(stamp / 1000) % 60) })
      if (req.method === 'GET') {
        const params = new URL(req.url).searchParams
        const board = params.get('board'), key = params.get('key'), device = params.get('device')
        if (!target(board, key, device)) return reject()
        if (!device && (params.size !== (params.has('v') ? 3 : 2) ||
            params.has('v') && params.get('v') !== String(RANK_VERSION) ||
            key! > boardKey(board, stamp) || boardExpiry(board, key!) * 1000 <= stamp)) return reject()
        const snapshot = await store.read(boardId(board, key!), device?.toLowerCase() ?? '',
          { key: 'rank:{rank}:get:' + minute + ':' + id, minute, expires })
        return snapshot ? rankResponse(snapshot, !device) : limited()
      }
      if (Number(req.headers.get('content-length')) > maxBody) return reject(413)
      let input: unknown
      try { input = await payload(req) } catch (error) { return reject(error instanceof RangeError ? 413 : 400) }
      if (req.method === 'DELETE') {
        const device = (input as { device?: unknown } | null)?.device
        if (typeof device !== 'string' || !uuid.test(device) || Object.keys(input as object).length !== 1) return reject()
        const dates = (['daily', 'weekly'] as const).flatMap(board => {
          const interval = board === 'daily' ? 1 : 7
          return Array.from({ length: board === 'daily' ? 31 : 10 }, (_, index) => {
            const key = boardKey(board, stamp - index * interval * dayMs)
            return { board, key }
          }).filter(({ key }) => boardExpiry(board, key) * 1000 > stamp)
        })
        await store.remove(device.toLowerCase(),
          dates.flatMap(({ board, key }) => Array.from({ length: RANK_VERSION }, (_, i) => (i + 1) + ':' + board + ':' + key)),
          dates.map(({ board, key }) => '3:' + board + ':' + key), expires + 7 * 86400)
        return json({ enabled: true, deleted: true })
      }
      if (!input || typeof input !== 'object' || !('board' in input)) return reject()
      if (!('version' in input) || input.version !== RANK_VERSION)
        return json({ enabled: true, code: 'rank-update-required', version: RANK_VERSION }, 409)
      if (!validPost(input) || !acceptsSubmission(input.board, input.key, stamp)) return reject()
      if (replayMinute !== minute) { replayMinute = minute; replayAttempts.clear() }
      const attempts = replayAttempts.get(id) ?? 0
      if (attempts >= 30) return limited()
      if (!attempts && replayAttempts.size >= 4096) replayAttempts.delete(replayAttempts.keys().next().value!)
      replayAttempts.set(id, attempts + 1)
      if (!rankPace(input.token, input.gaps)) return json({ enabled: true, code: 'rank-pace' }, 422)
      const verified = verifyRank(input.board, input.key, input.token)
      if (!verified) return reject(422)
      const device = input.device.toLowerCase()
      const result = await store.submit(boardId(input.board, input.key), device,
        { ...verified, name: input.name }, boardExpiry(input.board, input.key),
        { key: 'rank:{rank}:post:' + id, minute, expires,
          deviceTag: createHmac('sha256', dailySalt).update('device/' + device).digest('hex') }, deviceCap)
      if (result === 'limited') return limited()
      if (result === 'devices') return json({ enabled: true, code: 'rank-device-limit' }, 429)
      if (result === 'deleted') return json({ enabled: true, code: 'rank-device-deleted' }, 410)
      return json({ enabled: true, mine: publicRow(result) })
    } catch { return json({ enabled: true }, 502) }
  }
}

export function fromEnv(env: NodeJS.ProcessEnv) {
  for (const [url, token] of [
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
  ]) {
    if (url && token) {
      const cap = Number(env.RANK_DAILY_DEVICE_LIMIT)
      return leaderboardHandler(redisStore(url, token), token, Date.now,
        Number.isInteger(cap) && cap >= 1 && cap <= 100 ? cap : 20)
    }
  }
  return leaderboardHandler()
}
