import { once } from 'node:events'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pathToFileURL } from 'node:url'
import { fromEnv, leaderboardHandler } from '../src/server/leaderboard'
import { hitScript, readScript, redisStore, saveScript } from '../src/server/leaderboardStore'

type RedisValue = { score: number; info: string }
export function fakeRedis(now = Date.now) {
  const limits = new Map<string, { count: number; expires: number }>()
  const boards = new Map<string, { members: Map<string, RedisValue>; expires: number }>()
  return {
    limits, boards,
    command([op, script, count, ...args]: (string | number)[]) {
      if (op !== 'EVAL') throw Error('Unsupported fake Redis command')
      const key = String(args[0]), timestamp = now()
      if (script === hitScript && count === 1) {
        const entry = limits.get(key)
        if (entry && entry.expires > timestamp) return ++entry.count
        for (const [id, value] of limits) if (value.expires <= timestamp) limits.delete(id)
        limits.set(key, { count: 1, expires: timestamp + 60_000 })
        return 1
      }
      if (count !== 2) throw Error('Expected two keys')
      const device = String(args[2])
      let board = boards.get(key)
      if (board && board.expires <= timestamp) { boards.delete(key); board = undefined }
      if (script === saveScript) {
        const score = Number(args[3]), info = String(args[4]), expires = Number(args[5]) * 1000
        if (!board) {
          board = { members: new Map(), expires }
          boards.set(key, board)
        }
        const before = board.members.get(device)?.score ?? -1
        if (before <= score) board.members.set(device, { score, info })
        return Number(before <= score)
      }
      if (script !== readScript) throw Error('Unsupported fake Redis script')
      const entries = [...(board?.members ?? [])].sort(([a, x], [b, y]) =>
        y.score - x.score || (a < b ? 1 : a > b ? -1 : 0))
      const index = entries.findIndex(([id]) => id === device)
      const rows = entries.map(([, row], i) => [i + 1, String(row.score), row.info])
      return [entries.length, index + 1, rows.slice(0, 50), index < 0 ? [] : rows.slice(Math.max(0, index - 3), index + 4)]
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
    method, headers, ...(method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
  } as RequestInit)
  await sendResponse(res, await handle(request, req.socket.remoteAddress ?? 'unknown'))
}

export async function localLeaderboard(port = 0, initiallyEnabled = true, now = Date.now) {
  let enabled = initiallyEnabled
  const fake = fakeRedis(now)
  const disabled = fromEnv({})
  let handle: ReturnType<typeof leaderboardHandler>
  const server = createServer(async (req, res) => {
    try {
      if (req.url === '/redis' && req.method === 'POST' && req.headers.authorization === 'Bearer localhost-only') {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk)
        const command = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        await sendResponse(res, Response.json({ result: fake.command(command) }))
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
  handle = leaderboardHandler(store, 'localhost-only', now)
  return {
    url, store, fake,
    setEnabled(value: boolean) { enabled = value },
    close: () => new Promise<void>((done, fail) => server.close(e => e ? fail(e) : done())),
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const local = await localLeaderboard(4388, !process.argv.includes('--disabled'))
  console.log(local.url + '/api/leaderboard')
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void local.close() })
}
