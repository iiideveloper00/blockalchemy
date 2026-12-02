import { createHmac } from 'node:crypto'
import { acceptsSubmission, boardExpiry, validBoardKey, verifyRank } from '../core/leaderboardReplay'
import { dayKey, RULES_VERSION } from '../core/model'
import { nickname, nicknameCount } from '../i18n/leaderboard'
import { redisStore, type LeaderboardStore, type RankRequest, type RankSnapshot, type StoredRank } from './leaderboardStore'

const maxBody = 8192
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const json = (value: unknown, status = 200, headers?: Record<string, string>) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
const disabled = () => json({ enabled: false }, 503)
const reject = (status = 400) => json({ enabled: true }, status)
const publicRow = (r: StoredRank) => ({ ...r, names: [nickname(r.name, 0), nickname(r.name, 1)] })
const rankResponse = (ranks: RankSnapshot) => json({
  enabled: true, total: ranks.total, mine: ranks.mine && publicRow(ranks.mine),
  top: ranks.top.map(publicRow), nearby: ranks.nearby.map(publicRow),
})

function target(board: unknown, key: unknown, device: unknown): board is RankRequest['board'] {
  return (board === 'daily' || board === 'weekly') && typeof key === 'string' && validBoardKey(board, key) &&
    typeof device === 'string' && uuid.test(device)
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
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 5) return false
  const { board, key, device, token, name } = value as RankRequest
  return target(board, key, device) && typeof token === 'string' && token.length > 0 &&
    Number.isInteger(name) && name >= 0 && name < nicknameCount
}

export function leaderboardHandler(store?: LeaderboardStore, secret = '', now = Date.now) {
  return async (req: Request, ip: string) => {
    if (!store) return disabled()
    const stamp = now()
    const boardId = (board: RankRequest['board'], key: string) => RULES_VERSION + ':' + board + ':' + key
    try {
      if (req.method !== 'GET' && req.method !== 'POST') return json({ enabled: true }, 405, { Allow: 'GET, POST' })
      const minute = Math.floor(stamp / 60_000)
      const dailySalt = createHmac('sha256', secret).update('rank/' + dayKey(stamp)).digest()
      const id = createHmac('sha256', dailySalt).update(ip).digest('hex')
      const query = req.method === 'GET'
      const bucket = query ? 'rank:limit:get:' : 'rank:limit:'
      if (await store.hit(bucket + minute + ':' + id) > (query ? 60 : 10))
        return json({ enabled: true }, 429, { 'Retry-After': String(60 - Math.floor(stamp / 1000) % 60) })
      if (req.method === 'GET') {
        const params = new URL(req.url).searchParams
        const board = params.get('board'), key = params.get('key'), device = params.get('device')
        if (!target(board, key, device)) return reject()
        return rankResponse(await store.read(boardId(board, key!), device!.toLowerCase()))
      }
      if (Number(req.headers.get('content-length')) > maxBody) return reject(413)
      let input: unknown
      try { input = await payload(req) } catch (error) { return reject(error instanceof RangeError ? 413 : 400) }
      if (!validPost(input) || !acceptsSubmission(input.board, input.key, stamp)) return reject()
      const verified = verifyRank(input.board, input.key, input.token)
      if (!verified) return reject(422)
      const idBoard = boardId(input.board, input.key)
      const device = input.device.toLowerCase()
      await store.save(idBoard, device, { ...verified, name: input.name }, boardExpiry(input.board, input.key))
      return rankResponse(await store.read(idBoard, device))
    } catch { return json({ enabled: true }, 502) }
  }
}

export function fromEnv(env: NodeJS.ProcessEnv) {
  for (const [url, token] of [
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
  ]) {
    if (url && token) return leaderboardHandler(redisStore(url, token), token)
  }
  return leaderboardHandler()
}
