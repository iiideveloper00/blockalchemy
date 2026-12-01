import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { labArt } from '../src/render/cauldron'
import { figure } from '../src/render/alchemists'
import { enamelDefs, group, sparkle, stone } from '../src/render/engraving'
import { plateDefs } from '../src/render/plateDefs'

// Original single-stroke lettering for this plate. The build needs no installed fonts.
const lettering: Record<string, string> = {
  方: 'M22 4l5 6M4 15h40M21 16q-1 18-16 29M21 24h17l-4 19-6 2-4-4',
  塊: 'M3 19h13M10 9v26M3 38l13-6M28 3l-4 7M20 10h22v17H20zM31 11v15M21 19h20M27 28q-1 12-13 17M32 28v10q0 6 5 6h6q3 0 3-6M39 29l-4 7 8-2m-2-3 3 5',
  煉: 'M11 6v19q0 12-8 20M3 14l3 10M17 12l-5 9M11 31l6 6M20 10h25M21 16h22v16H21zM24 20l4 7M39 20l-4 7M32 4v41M31 32L18 43M34 32l12 10',
  金: 'M24 4Q16 15 3 21M24 5q10 11 21 14M14 19h21M8 28h32M24 20v22M11 33l5 6M37 32l-5 7M4 43h40',
  術: 'M12 5l-8 9M13 16L3 28M9 23v21M16 18h18M24 6v38M19 24l-6 14M29 25l4 10M29 8l3 5M36 10h9M35 19h11M41 20v22l-3 2-3-3',
  一: 'M3 25h42',
  手: 'M37 5Q25 9 9 11M8 20h31M3 29h42M25 10v31l-4 4-6-4',
  成: 'M6 43q7-10 7-30h30M13 23h13l-2 12-5 1M30 4q0 30 12 40l4-7M41 21q-6 15-17 23M36 5l4 4',
}
const latin: Record<string, string> = {
  B:'M0 14V0h4q7 0 4 5L5 7H0m5 0q7 0 4 5l-3 2H0', L:'M0 0v14h9',
  O:'M3 0h4l3 3v8l-3 3H3l-3-3V3Z', C:'M10 2 7 0H3L0 3v8l3 3h4l3-2',
  K:'M0 0v14M9 0 1 8l9 6', A:'M0 14 5 0l5 14M2 9h6', H:'M0 0v14M10 0v14M0 7h10',
  E:'M10 0H0v14h10M0 7h8', M:'M0 14V0l5 8 5-8v14', Y:'M0 0l5 7 5-7M5 7v7',
}
function inscription(word: string, glyphs: Record<string,string>, advance: number, weight: number, color: string) {
  return '<g fill="none" stroke="' + color + '" stroke-width="' + weight + '" stroke-linejoin="round" stroke-linecap="square">' +
    [...word].map((letter,i) => group('translate(' + i * advance + ' 0)', '<path d="' + glyphs[letter] + '"/>')).join('') + '</g>'
}
const stars = Array.from({length: 52}, (_, i) =>
  sparkle(48 + i * 113 % 505, 56 + i * 83 % 508, i % 5 === 0 ? 2.8 : 1.1, '#a4c5b5'),
).join('')
const pot = labArt().replace('<svg ', '<svg x="533" y="58" width="866" height="524" ')
const apprentice = figure(0, 255).replace('<svg ', '<svg x="571" y="242" ').replace('height="255"', 'height="319"')
const title = inscription('方塊煉金術', lettering, 54, 3.1, '#fbe5b7')
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  ${enamelDefs}${plateDefs}
  <defs>
    <radialGradient id="paper" cx=".31" cy=".42" r=".86"><stop stop-color="#26434a"/><stop offset=".55" stop-color="#182835"/><stop offset="1" stop-color="#101625"/></radialGradient>
    <clipPath id="portal"><path d="M566 608V206Q569 75 731 24h436v584Z"/></clipPath>
  </defs>
  <rect width="1200" height="630" fill="url(#paper)"/>
  <g opacity=".48">${stars}</g>
  <g clip-path="url(#portal)">
    <rect x="566" y="24" width="610" height="584" fill="url(#night-window)"/>
    <g transform="translate(570 0)">${stars}</g>
    <path d="M560 370l88-85 48 30 89-104 80 82 55-49 60 64 86-91 118 86v234H560Z" fill="#3a535e"/>
    <path d="M560 407l112-64 53 23 90-56 117 66 107-89 144 60v180H560Z" fill="#2c434e"/>
    <path d="M559 427q166-52 307-17t318-15v209H559Z" fill="#223941"/>
    <path d="M560 534q300-33 622-5v82H560Z" fill="#1d2933" stroke="#9e865f" stroke-width="2"/>
    ${pot}${apprentice}
  </g>
  <g fill="none" stroke="#bc9a66"><path d="M566 608V206Q569 75 731 24M556 608V206Q559 67 726 24" />
    <rect x="24" y="24" width="1152" height="582"/><path d="M34 97V34h69m1064 500v63h-69"/></g>
  <g stroke="#87bbab" fill="none" opacity=".65"><path d="M74 160h152m28 0h196"/><path d="m233 160 7-7 7 7-7 7Z"/></g>
  ${group('translate(80 190) scale(1.72)', inscription('BLOCKALCHEMY', latin, 21, 1.25, '#9bd3c2'))}
  ${group('translate(73 251) scale(1.78)', title)}
  ${group('translate(80 389) scale(.77)', inscription('一手成金', lettering, 68, 3.4, '#f4d29f'))}
  <path d="M81 497h386" stroke="#816e59"/>
  ${[4,1,0,2].map((t,i) => stone(91 + 30*i,522,8,t)).join('')}
</svg>`
const require = createRequire(import.meta.url)
await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')))
const image = new Resvg(card)
writeFileSync('public/og.png', image.render().asPng())
