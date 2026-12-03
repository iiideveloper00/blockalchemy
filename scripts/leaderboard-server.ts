import { once } from 'node:events'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { fromEnv, leaderboardHandler } from '../src/server/leaderboard'
import { readScript, redisStore, removeScript, submitScript } from '../src/server/leaderboardStore'

type RedisValue = { score: number; info: string }
export function fakeRedis(now = Date.now) {
  const limits = new Map<string, { count: number; expires: number; minute?: number; devices?: Set<string> }>()
  const boards = new Map<string, { members: Map<string, RedisValue>; expires: number }>()
  const tombstones = new Map<string, number>()
  const metrics = { rest: 0, redis: 0 }
  const current = (key: string, timestamp: number) => {
    const board = boards.get(key)
    if (board && board.expires > timestamp) return board
    boards.delete(key)
  }
  const ranks = (board?: { members: Map<string, RedisValue> }) =>
    [...(board?.members ?? [])].sort(([a, x], [b, y]) => y.score - x.score || b.localeCompare(a, 'en'))
  return {
    limits, boards, metrics,
    command([op, script, count, ...args]: (string | number)[]) {
      const key = String(args[0]), timestamp = now()
      if (op === 'ZREM' || op === 'HDEL') {
        metrics.redis++
        return Number(boards.get(String(script))?.members.delete(String(count)) ?? false)
      }
      if (op !== 'EVAL') throw Error('Unsupported fake Redis command')
      if (script === removeScript) {
        const device = String(args[Number(count)])
        tombstones.set(key, Number(args[Number(count) + 1]) * 1000)
        for (let i = 1; i < Number(count); i += 2) boards.get(String(args[i]))?.members.delete(device)
        metrics.redis += Number(count)
        return 1
      }
      if (script === submitScript && count === 4) {
        const [, , rate, tombstone, rawDevice, rawScore, rawInfo, rawExpiry, minute, dailyExpiry, cap, rawTag] = args
        const device = String(rawDevice), score = Number(rawScore), info = String(rawInfo)
        metrics.redis++
        if ((tombstones.get(String(tombstone)) ?? 0) > timestamp) return 'deleted'
        const previous = limits.get(String(rate))
        const devices = (previous && previous.expires > timestamp ? previous.devices : undefined) ?? new Set<string>()
        const tries = previous?.minute === minute ? previous!.count : 0
        if (tries >= 10) return 'limited'
        const tag = String(rawTag)
        const allowed = devices.has(tag) || devices.size < Number(cap)
        if (allowed) devices.add(tag)
        limits.set(String(rate), { count: tries + 1, minute: Number(minute), expires: Number(dailyExpiry) * 1000, devices })
        metrics.redis++
        if (!allowed) return 'devices'
        let board = current(key, timestamp)
        if (!board) {
          board = { members: new Map(), expires: Number(rawExpiry) * 1000 }
          boards.set(key, board)
        }
        const before = board.members.get(device)
        const changed = !before || score > before.score
        if (!before || score >= before.score) board.members.set(device, { score, info })
        const rank = ranks(board).findIndex(([id]) => id === device)
        metrics.redis += 3 + Number(!changed) + 2 * Number(changed && rank === 0)
        const best = board.members.get(device)!
        return [rank + 1, String(best.score), best.info]
      }
      if (script !== readScript || count !== 3) throw Error('Unsupported fake Redis script')
      const device = String(args[3])
      if (device) {
        const limit = String(args[2])
        const previous = limits.get(limit)
        const active = previous && previous.expires > timestamp
        for (const [id, value] of limits) if (value.expires <= timestamp) limits.delete(id)
        const count = active ? ++previous.count : 1
        if (!active) limits.set(limit, { count, expires: timestamp + 60_000 })
        metrics.redis += active ? 1 : 2
        if (count > 60) return null
      }
      const entries = ranks(current(key, timestamp))
      const index = entries.findIndex(([id]) => id === device)
      const rows = entries.map(([, row], i) => [i + 1, String(row.score), row.info])
      metrics.redis += device ? 2 + 2 * Number(index >= 0) : 2 + Number(rows.length > 0)
      return [entries.length, index + 1, device ? [] : rows.slice(0, 50),
        index < 0 ? [] : rows.slice(Math.max(0, index - 3), index + 4)]
    },
  }
}

export async function sendResponse(res: ServerResponse, response: Response) {
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
}
export async function serveRank(req: IncomingMessage, res: ServerResponse, handle: ReturnType<typeof leaderboardHandler>) {
  const method = req.method ?? 'GET'
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) if (value) headers.set(name, String(value))
  const request = new Request(new URL(req.url!, 'http://localhost'), {
    method, headers, ...(['POST', 'DELETE'].includes(method) ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
  } as RequestInit)
  await sendResponse(res, await handle(request, req.socket.remoteAddress ?? 'unknown'))
}

export async function localLeaderboard(port = 0, initiallyEnabled = true, now = Date.now, cap = 20) {
  let enabled = initiallyEnabled
  const fake = fakeRedis(now)
  const disabled = fromEnv({})
  let handle: ReturnType<typeof leaderboardHandler>
  const server = createServer(async (req, res) => {
    try {
      if (['/redis', '/redis/pipeline'].includes(req.url ?? '') && req.method === 'POST' && req.headers.authorization === 'Bearer localhost-only') {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk)
        const command = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        fake.metrics.rest++
        const result = req.url?.endsWith('/pipeline')
          ? command.map((part: (string | number)[]) => ({ result: fake.command(part) }))
          : { result: fake.command(command) }
        await sendResponse(res, Response.json(result))
      } else if (req.url?.split('?')[0] === '/api/leaderboard') {
        await serveRank(req, res, enabled ? handle : disabled)
      } else res.writeHead(404).end()
    } catch { res.writeHead(500).end() }
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Missing local address')
  const url = 'http://127.0.0.1:' + address.port
  const store = redisStore(url + '/redis', 'localhost-only')
  handle = leaderboardHandler(store, 'localhost-only', now, cap)
  return {
    url, store, fake,
    seed(board: string, device: string, row: { score: number; hero: number; name: number }, expires: number, legacy = false) {
      const key = (legacy ? 'rank:{' + board + '}' : 'rank:{rank}:' + board) + ':scores'
      const entry = fake.boards.get(key) ?? { members: new Map(), expires: expires * 1000 }
      entry.members.set(device, { score: row.score, info: row.hero + ':' + row.name })
      fake.boards.set(key, entry)
    },
    setEnabled(value: boolean) { enabled = value },
    close: () => new Promise<void>((done, fail) => server.close(e => e ? fail(e) : done())),
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const local = await localLeaderboard(4388, !process.argv.includes('--disabled'))
  console.log(local.url + '/api/leaderboard')
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void local.close() })
}
