import type { BoardKind } from '../core/ranking'

export type StoredRank = { rank: number; hero: number; name: number; score: number }
export type RankSnapshot = { total: number; mine: StoredRank | null; top: StoredRank[]; nearby: StoredRank[] }
export interface LeaderboardStore {
  hit(key: string): Promise<number>
  save(board: string, device: string, row: Omit<StoredRank, 'rank'>, expiresAt: number): Promise<void>
  read(board: string, device: string): Promise<RankSnapshot>
}
export type RankRequest = { board: BoardKind; key: string; device: string; token: string; name: number }

// Keep each score and its metadata atomic, including when requests for the same UUID race.
export const saveScript = `
local before = tonumber(redis.call('ZSCORE', KEYS[1], ARGV[1]))
local score = tonumber(ARGV[2])
if before and score < before then return 0 end
if not before or score > before then redis.call('ZADD', KEYS[1], ARGV[2], ARGV[1]) end
redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
redis.call('EXPIREAT', KEYS[1], ARGV[4])
redis.call('EXPIREAT', KEYS[2], ARGV[4])
return 1`
export const hitScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], 60) end
return count`
export const readScript = `
local rank = redis.call('ZREVRANK', KEYS[1], ARGV[1])
local top = redis.call('ZREVRANGE', KEYS[1], 0, 49, 'WITHSCORES')
local function rows(scores, offset)
  if #scores == 0 then return {} end
  local ids = {}
  for i=1,#scores,2 do ids[#ids+1] = scores[i] end
  local info = redis.call('HMGET', KEYS[2], unpack(ids))
  local output = {}
  for i=1,#ids do output[i] = {offset+i, scores[2*i], info[i]} end
  return output
end
local nearby, start = {}, 0
if rank then
  start = math.max(0, rank-3)
  nearby = redis.call('ZREVRANGE', KEYS[1], start, rank+3, 'WITHSCORES')
end
return {redis.call('ZCARD', KEYS[1]), rank and rank+1 or 0, rows(top, 0), rows(nearby, start)}`

type WireRank = [number, string | number, string]
export function redisStore(url: string, token: string): LeaderboardStore {
  async function command<T>(args: (number | string)[]): Promise<T> {
    const response = await fetch(url, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) throw Error('Redis response')
    const { result, error } = await response.json() as { result: T; error?: string }
    if (error || result === undefined) throw Error('Redis command')
    return result
  }
  // Shared hash tag keeps the sorted set and its metadata in the same Redis slot.
  const keys = (board: string) => ['rank:{' + board + '}:scores', 'rank:{' + board + '}:info']
  const rows = (wire: WireRank[]) => wire.map(([rank, score, info]) => {
    const [hero, name] = info.split(':').map(Number)
    return { rank, score: Number(score), hero, name }
  })
  return {
    hit: key => command<number>(['EVAL', hitScript, 1, key]),
    async save(board, device, row, expiresAt) {
      await command(['EVAL', saveScript, 2, ...keys(board), device, row.score, row.hero + ':' + row.name, expiresAt])
    },
    async read(board, device) {
      const [total, rank, top, nearby] = await command<[number, number, WireRank[], WireRank[]]>(
        ['EVAL', readScript, 2, ...keys(board), device],
      )
      const around = rows(nearby)
      return { total, mine: around.find(r => r.rank === rank) ?? null, top: rows(top), nearby: around }
    },
  }
}
