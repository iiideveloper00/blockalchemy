import { createHash } from 'node:crypto'
import type { BoardKind } from '../core/ranking'

export type StoredRank = { rank: number; hero: number; name: number; score: number }
export type RankSnapshot = { total: number; mine: StoredRank | null; top: StoredRank[]; nearby: StoredRank[] }
export type RankRequest = {
  board: BoardKind; key: string; device: string; token: string; name: number; version: number; gaps: number[]
}
export type Rate = { key: string; minute: number; expires: number; deviceTag?: string }
type Write = 'limited' | 'devices' | 'deleted' | StoredRank
export interface LeaderboardStore {
  submit(board: string, device: string, row: Omit<StoredRank, 'rank'>, expires: number, rate: Rate, cap: number): Promise<Write>
  read(board: string, device: string, rate: Rate): Promise<RankSnapshot | null>
  remove(device: string, boards: string[], legacy: string[], until: number): Promise<void>
}

const rowHelpers = `
local function rows(scores, offset)
  if #scores == 0 then return {} end
  local ids = {}
  for i=1,#scores,2 do ids[#ids+1] = scores[i] end
  local info = redis.call('HMGET', KEYS[2], unpack(ids))
  local output = {}
  for i=1,#ids do output[i] = {offset+i, scores[2*i], info[i]} end
  return output
end`

// One bounded bucket across daily/weekly. Only UUID membership uses the daily TTL.
export const submitScript = `
local flags = redis.call('MGET', KEYS[3], KEYS[4])
if flags[2] then return 'deleted' end
local bucket = flags[1] and cjson.decode(flags[1]) or {minute=-1, count=0, devices={}}
local minute = tonumber(ARGV[5])
if bucket.minute ~= minute then bucket.minute = minute; bucket.count = 0 end
if bucket.count >= 10 then return 'limited' end
local device = ARGV[1]
local tag = ARGV[8]
local known = false
for _, id in ipairs(bucket.devices) do if id == tag then known = true; break end end
bucket.count = bucket.count + 1
local allowed = known or #bucket.devices < tonumber(ARGV[7])
if allowed and not known then table.insert(bucket.devices, tag) end
redis.call('SET', KEYS[3], cjson.encode(bucket), 'EXAT', ARGV[6])
if not allowed then return 'devices' end
local changed = redis.call('ZADD', KEYS[1], 'GT', 'CH', ARGV[2], device)
local before = changed == 0 and redis.call('ZSCORE', KEYS[1], device)
local rank = redis.call('ZREVRANK', KEYS[1], device)
local score = tonumber(ARGV[2])
local info = ARGV[3]
if not before or score >= tonumber(before) then
  redis.call('HSET', KEYS[2], device, info)
  -- The first write is always rank zero. Later leaders leave the expiry intact.
  if changed == 1 and rank == 0 then
    redis.call('EXPIREAT', KEYS[1], ARGV[4])
    redis.call('EXPIREAT', KEYS[2], ARGV[4])
  end
else
  score = before
  info = redis.call('HGET', KEYS[2], device)
end
return {rank+1, score == tonumber(ARGV[2]) and ARGV[2] or score, info}`

export const readScript = rowHelpers + `
local device = ARGV[1]
local index, top, nearby = 0, {}, {}
if device == '' then
  top = rows(redis.call('ZREVRANGE', KEYS[1], 0, 49, 'WITHSCORES'), 0)
else
  local count = redis.call('INCR', KEYS[3])
  if count == 1 then redis.call('EXPIRE', KEYS[3], 60) end
  if count > 60 then return false end
  local rank = redis.call('ZREVRANK', KEYS[1], device)
  if rank then
    index = rank + 1
    local start = math.max(0, rank-3)
    nearby = rows(redis.call('ZREVRANGE', KEYS[1], start, rank+3, 'WITHSCORES'), start)
  end
end
return {redis.call('ZCARD', KEYS[1]), index, top, nearby}`

export const removeScript = `
redis.call('SET', KEYS[1], '1', 'EXAT', ARGV[2])
for i=2,#KEYS,2 do
  redis.call('ZREM', KEYS[i], ARGV[1])
  redis.call('HDEL', KEYS[i+1], ARGV[1])
end
return 1`

type WireRank = [number, string | number, string]
type Arg = number | string
export function redisStore(url: string, token: string): LeaderboardStore {
  async function rest<T>(args: Arg[] | Arg[][], path = ''): Promise<T> {
    const response = await fetch(url.replace(/\/$/, '') + path, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) throw Error('Redis response')
    return await response.json() as T
  }
  async function command<T>(args: Arg[]) {
    const { result, error } = await rest<{ result: T; error?: string }>(args)
    if (error || result === undefined) throw Error('Redis command')
    return result
  }
  const keys = (board: string) => ['rank:{rank}:' + board + ':scores', 'rank:{rank}:' + board + ':info']
  const tombstone = (device: string) => 'rank:{rank}:deleted:' + createHash('sha256').update(device).digest('hex')
  const row = ([rank, score, info]: WireRank) => {
    const [hero, name] = info.split(':').map(Number)
    return { rank, score: Number(score), hero, name }
  }
  return {
    async submit(board, device, score, expires, rate, cap) {
      const result = await command<WireRank | Exclude<Write, StoredRank>>(
        ['EVAL', submitScript, 4, ...keys(board), rate.key, tombstone(device), device,
          score.score, score.hero + ':' + score.name, expires, rate.minute, rate.expires, cap, rate.deviceTag!],
      )
      return typeof result === 'string' ? result : row(result)
    },
    async read(board, device, rate) {
      const result = await command<[number, number, WireRank[], WireRank[]] | null>(
        ['EVAL', readScript, 3, ...keys(board), rate.key, device],
      )
      if (!result) return null
      const [total, rank, top, nearby] = result
      const around = nearby.map(row)
      return { total, mine: around.find(r => r.rank === rank) ?? null, top: top.map(row), nearby: around }
    },
    async remove(device, boards, legacy, until) {
      const oldKeys = legacy.flatMap(board => [
        ['ZREM', 'rank:{' + board + '}:scores', device], ['HDEL', 'rank:{' + board + '}:info', device],
      ])
      if (oldKeys.length) {
        const replies = await rest<{ result?: number; error?: string }[]>(oldKeys, '/pipeline')
        if (replies.length !== oldKeys.length || replies.some(reply => reply.error || typeof reply.result !== 'number'))
          throw Error('Legacy rank deletion')
      }
      const targets = boards.flatMap(keys)
      await command(['EVAL', removeScript, targets.length + 1, tombstone(device), ...targets, device, until])
    },
  }
}
