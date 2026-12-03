import { defineConfig } from 'vite'

// Bundle core modules already needed for save validation together so they
// share a gzip dictionary. Optional UI, replay upload, and trials stay lazy.
const startupCore = new Set([
  'calendar.ts', 'challenge.ts', 'events.ts', 'events/festival.ts', 'fusion.ts', 'game.ts',
  'journal.ts', 'links.ts', 'loop.ts', 'model.ts', 'modes.ts', 'profile.ts',
  'progression.ts', 'ranking.ts', 'relicSeats.ts', 'relics.ts', 'replay.ts', 'route.ts', 'shapes.ts', 'shop.ts', 'workshop.ts',
])

// The fake API binds to localhost and the proxy is explicitly selected.
export default defineConfig(() => {
  const backend = process.env.BLOCKALCHEMY_RANK_PROXY
  const proxy = backend ? { '/api/leaderboard': backend } : undefined
  return {
    define: {
      __RANK_ENABLED__: Boolean(
        (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
        (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      ),
    },
    server: { proxy }, preview: { proxy },
    build: {
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id) {
            if (startupCore.has(id.split('/src/core/')[1])) return 'core'
          },
        },
      },
    },
  }
})
