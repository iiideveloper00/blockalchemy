import { readFileSync, writeFileSync } from 'node:fs'
import { privacy } from '../src/i18n/privacy'

const issues = 'https://github.com/iiideveloper00/blockalchemy/issues'
const block = ([id, words]: [string, typeof privacy[keyof typeof privacy]]) =>
  `<article id="${id}" lang="${words.language}" aria-labelledby="${id}-title">
  <h1 id="${id}-title">${words.title}</h1>
  ${words.sections.map(([title, ...items]) => `<section><h2>${title}</h2>
  <ul>${items.map(item => `<li>${item}</li>`).join('')}</ul></section>`).join('\n  ')}
  <section><h2>${words.contactTitle}</h2>
  <ul><li><a href="${issues}">${words.contact} · GitHub Issues</a></li></ul></section>
</article>`
writeFileSync('public/privacy.html', `<!doctype html>
<html lang="zh-Hant-TW">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#101322">
<link rel="icon" type="image/png" href="/icon-192.png">
<title>${privacy.zh.title} | Blockalchemy</title>
<style>
${readFileSync('src/ui/font-faces.css', 'utf8').split('@font-face').filter(face => face.includes('font-weight: 500')).map(face => '@font-face' + face).join('')}
:root{color-scheme:dark;background:#101322;color:#f4ead8;font:500 1rem/1.7 "GenSen Game",sans-serif}
body{max-width:42rem;margin:0 auto;padding:1.5rem 1.125rem 4rem}
nav{display:flex;gap:1rem;position:sticky;top:0;background:#101322;padding:.35rem 0}
a{color:#a5dfd0;text-underline-offset:.23em}
article{scroll-margin-top:3rem;margin:1.25rem 0 2rem}
article+article{border-top:1px solid #46505f;padding-top:1.4rem}
section{border-top:1px solid #46505f;padding:.85rem 0}
h1{line-height:1.2;font-size:1.75rem;margin:0 0 1rem}
h2{line-height:1.35;font-size:1.13rem;color:#f3d999;margin:0 0 .3rem}
ul{margin:0;padding-inline-start:1.25rem}
li+li{margin-top:.35rem}
</style>
<nav><a href="/" aria-label="方塊煉金術">←</a><a href="#zh" lang="zh-Hant-TW">中文</a><a href="#en" lang="en">English</a></nav>
<main>
${Object.entries(privacy).map(block).join('\n')}
</main>
</html>
`)
