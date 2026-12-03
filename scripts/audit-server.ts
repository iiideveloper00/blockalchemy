import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
import { Readable } from 'node:stream'

/** Serve the actual release files with gzip, including on the throttled localhost link. */
export async function auditServer(before: boolean, port: number, directory: string | (() => string) = before ? '.qa/r09-baseline' : 'dist', api?: string) {
  const release = typeof directory === 'string' ? () => directory : directory
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json' }
  const server = createServer(async (req, res) => {
    const root = resolve(release())
    const path = new URL(req.url!, 'http://localhost').pathname
    if (path === '/api/leaderboard') {
      if (!api) {
        res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end('{"enabled":false}')
        return
      }
      try {
        const response = await fetch(api + req.url, ['POST', 'DELETE'].includes(req.method ?? '') ? {
          method: req.method, headers: { 'Content-Type': req.headers['content-type'] ?? '' },
          body: Readable.toWeb(req), duplex: 'half',
        } as RequestInit : undefined)
        res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()))
      } catch { res.writeHead(502).end() }
      return
    }
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path === '/privacy' ? '/privacy.html' : path))
    try {
      if (!file.startsWith(root + sep)) throw Error('outside build')
      let data = await readFile(file)
      const type = types[extname(file)]
      if (/javascript|css|html/.test(type) && req.headers['accept-encoding']?.includes('gzip')) {
        data = gzipSync(data)
        res.setHeader('Content-Encoding', 'gzip')
      }
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length }).end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((done, reject) => server.once('error', reject).listen(port, '127.0.0.1', done))
  return server
}
