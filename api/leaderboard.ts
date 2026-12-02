import { fromEnv } from '../src/server/leaderboard'

const handle = fromEnv(process.env)

export default {
  fetch(request: Request) {
    // Vercel overwrites this header at ingress. Local testing injects the socket address instead.
    const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown'
    return handle(request, ip)
  },
}
