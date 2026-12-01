import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gameUrl } from '../src/core/links'

const html = readFileSync('dist/index.html', 'utf8')
const tags = new Map<string, string>()
for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
  const attrs = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name, value]))
  const key = attrs.property ?? attrs.name
  if (key) {
    assert(!tags.has(key), 'Duplicate meta tag: ' + key)
    tags.set(key, attrs.content)
  }
}
function content(key: string) {
  const value = tags.get(key)?.trim()
  assert(value, 'Missing meta content: ' + key)
  return value
}
const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
assert(title?.includes('方塊煉金術'))
const description = content('description')
assert([...description].length >= 45 && [...description].length <= 85 && /\p{Script=Han}/u.test(description))
assert.match(content('theme-color'), /^#[\da-f]{6}$/i)
const page = new URL(content('og:url'))
assert.equal(page.href, new URL(gameUrl).href)
const image = new URL(content('og:image'))
assert.equal(image.href, new URL('/og.png', page).href)
for (const prefix of ['og:', 'twitter:']) {
  assert.equal(content(prefix + 'title'), title)
  assert.equal(content(prefix + 'description'), description)
  content(prefix + 'image:alt')
}
assert.equal(content('twitter:image'), image.href)
assert.equal(content('twitter:card'), 'summary_large_image')
assert.equal(content('og:type'), 'website')
assert.equal(content('og:locale'), 'zh_TW')
assert.equal(content('og:locale:alternate'), 'en_US')
assert.equal(content('og:image:type'), 'image/png')
const png = readFileSync('dist' + image.pathname)
assert(png.equals(readFileSync('public/og.png')), 'The build must serve the generated artwork')
assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
assert.equal(png.toString('ascii', 12, 16), 'IHDR')
for (const [i, key, expected] of [[16, 'width', 1200], [20, 'height', 630]] as const) {
  assert.equal(png.readUInt32BE(i), expected)
  assert.equal(content('og:image:' + key), String(expected))
}
console.log('Social metadata OK · ' + image.href + ' · 1200 × 630 PNG')
