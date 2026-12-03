import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative, resolve } from 'node:path'
const out = resolve(process.argv[2] ?? 'dist')
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js' && f.name !== 'og.png' && f.name !== 'assetlinks.json' && f.name !== 'privacy.html' && f.name !== 'board.png' && f.name !== 'fusion.png')
  .map((f) => '/' + relative(out, join(f.parentPath, f.name)).replaceAll('\\', '/'))
  .sort()
const h = createHash('sha256')
for (const file of files) h.update(readFileSync(join(out, file)))
const cache = 'blockalchemy-' + h.digest('hex').slice(0, 14)
writeFileSync(
  join(out, 'sw.js'),
  `const CACHE=${JSON.stringify(cache)},FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('blockalchemy-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==self.location.origin||u.pathname==='/api'||u.pathname.startsWith('/api/')||u.pathname.startsWith('/.well-known/')||(u.pathname==='/privacy'||u.pathname==='/privacy.html')||e.request.method!=='GET')return;
if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(c=>c.match('/index.html')).then(hit=>hit||fetch(e.request)));return}
if(FILES.includes(u.pathname))e.respondWith(caches.open(CACHE).then(c=>c.match(u.pathname)).then(hit=>hit||fetch(e.request)));});`,
)
