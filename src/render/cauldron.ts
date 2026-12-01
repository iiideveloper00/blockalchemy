import { palette } from './palette'
const jewel = (x: number, y: number, side: number, color: number) => {
  const [a, b, c] = palette[color]
  return (
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    side / 20 +
    ')"><path d="m0 5 10-5 10 5-10 6z" fill="' +
    a +
    '"/><path d="m0 5 10 6v12L0 17z" fill="' +
    b +
    '"/><path d="m10 11 10-6v12l-10 6z" fill="' +
    c +
    '"/><path d="m2 6 8 4 7-4" fill="none" stroke="white" opacity=".55"/></g>'
  )
}
export function labArt() {
  const stars = Array.from({ length: 39 }, (_, i) => {
    const x = 12 + ((i * 97) % 396),
      y = 10 + ((i * 43) % 195)
    return i % 6 === 0
      ? '<path d="M' + x + ' ' + (y - 3) + 'v6m-3-3h6" stroke="#dcbe82" opacity=".65"/>'
      : '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i % 3 === 0 ? 1.2 : 0.7) +
          '" fill="#b4b7be" opacity=".6"/>'
  }).join('')
  const ticks = Array.from(
    { length: 72 },
    (_, i) => '<path d="M210 14v' + (i % 6 ? 3 : 7) + '" transform="rotate(' + i * 5 + ' 210 132)"/>',
  ).join('')
  return `<svg class="lab-art" viewBox="0 0 420 254" aria-hidden="true"><defs>
 <radialGradient id="halo"><stop stop-color="#548b85" stop-opacity=".36"/><stop offset=".65" stop-color="#536475" stop-opacity=".15"/><stop offset="1" stop-color="#323749" stop-opacity="0"/></radialGradient>
 <linearGradient id="brass" x2=".9" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#715742"/><stop offset=".24" stop-color="#edcd85"/><stop offset=".46" stop-color="#926a3c"/><stop offset=".68" stop-color="#e4b76c"/><stop offset="1" stop-color="#5f4436"/></linearGradient>
 <linearGradient id="body" x1="0" x2="1" y1="0" y2=".6"><stop stop-color="#151e32"/><stop offset=".22" stop-color="#46716b"/><stop offset=".38" stop-color="#29494a"/><stop offset=".7" stop-color="#192a39"/><stop offset=".9" stop-color="#34504e"/><stop offset="1" stop-color="#131d2a"/></linearGradient>
 <radialGradient id="brew"><stop stop-color="#c3fff0"/><stop offset=".32" stop-color="#76e2c5"/><stop offset=".72" stop-color="#3ba99c"/><stop offset="1" stop-color="#18535e"/></radialGradient>
 <linearGradient id="steam" x2="0" y2="1"><stop stop-color="#a5eadb" stop-opacity="0"/><stop offset="1" stop-color="#87e4c1" stop-opacity=".72"/></linearGradient>
 <filter id="glow"><feGaussianBlur stdDeviation="4"/></filter></defs>
 <ellipse cx="210" cy="134" rx="186" ry="130" fill="url(#halo)"/>${stars}
 <g fill="none" stroke="#baa674" opacity=".31" stroke-width=".75"><circle cx="210" cy="132" r="114"/><circle cx="210" cy="132" r="102" stroke-dasharray="2 6"/><circle cx="210" cy="132" r="91"/><path d="m210 24 94 162H116zM210 238l-93-161h186z" opacity=".45"/>${ticks}
 <path d="M26 158h63m243 0h62M210 5v16m-6-8h12"/></g>
 <g opacity=".7" fill="none" stroke="#ab9164"><path d="m73 82 18-15 19 10m208-12 21 16 16-7"/><circle cx="73" cy="82" r="2"/><circle cx="91" cy="67" r="2"/><circle cx="339" cy="81" r="2"/></g>
 <ellipse cx="210" cy="233" rx="110" ry="8" fill="#080e18" opacity=".75"/><ellipse cx="210" cy="231" rx="96" ry="5" fill="none" stroke="#776044" stroke-dasharray="43 6 2 7" opacity=".6"/>
 <g fill="none" stroke="url(#steam)" stroke-linecap="round" class="vapour"><path d="M192 143c-31-22 32-27 9-53-14-18-9-32 0-42" stroke-width="3"/><path d="M226 145c41-30-19-39 7-64 12-12 15-29 2-37" stroke-width="2"/><path d="M209 140c25-20-20-20-3-45" stroke-width="7" filter="url(#glow)"/></g>
 <g class="crystals">${jewel(191, 48, 19, 2)}${jewel(201, 53.5, 19, 2)}${jewel(211, 59, 19, 2)}${jewel(201, 64.5, 19, 2)}
 ${jewel(165, 87, 16, 3)}${jewel(173, 91.5, 16, 3)}${jewel(165, 96, 16, 3)}
 ${jewel(237, 90, 18, 1)}${jewel(246, 85, 18, 1)}${jewel(246, 74, 18, 1)}
 ${jewel(208, 106, 15, 0)}${jewel(215.5, 110, 15, 0)}</g>
 <g fill="none" stroke-linejoin="round"><path d="M142 150c-31-24-44 9-21 23l22 6m135-29c31-24 44 9 21 23l-22 6" stroke="#342c2d" stroke-width="11"/><path d="M142 149c-31-24-44 9-21 23l22 6m135-29c31-24 44 9 21 23l-22 6" stroke="url(#brass)" stroke-width="6"/></g>
 <path d="m161 205-8 20q-1 5 6 3l16-16m74-7 10 20q1 5-6 3l-16-16" fill="url(#brass)" stroke="#74583d"/>
 <path d="M139 140q-14 48 13 66 19 14 58 15 40-1 58-15 27-20 13-66z" fill="url(#body)" stroke="#9e875f" stroke-width="1.5"/>
 <g fill="none" stroke="#ac9970"><path d="M140 154q70 31 140 0m-141 4q71 31 142-1M148 199q64 34 124-1" opacity=".68"/><path d="m148 165 10 12 8-6 10 12 10-7m49-1 9 7 11-12 8 5 9-12" opacity=".46"/></g>
 <ellipse cx="210" cy="143" rx="76" ry="19" fill="#70563c" stroke="#e6c182" stroke-width="2"/><ellipse cx="210" cy="141" rx="70" ry="15" fill="#172f39" stroke="#ab9967" stroke-width="2"/><ellipse cx="210" cy="143" rx="65" ry="11" fill="url(#brew)"/><ellipse cx="210" cy="142" rx="53" ry="7" fill="none" stroke="#b8f7db" opacity=".55"/><ellipse cx="210" cy="140" rx="44" ry="5" fill="#8affdd" opacity=".4" filter="url(#glow)"/>
 <g stroke="url(#brass)" fill="#1a353c"><path d="m210 159 19 20-19 25-19-25z" stroke-width="3"/><path d="m210 170 9 10-9 12-9-12z"/><path d="m210 173 4 7-4 6-4-6z" fill="#95ddbd"/></g>
 <g class="brew-bubbles" fill="#9fe5c9"><circle cx="179" cy="120" r="2"/><circle cx="231" cy="111" r="1.5"/><circle cx="220" cy="132" r="2.5"/><path d="m181 62 1.4 4.6 4.6 1.4-4.6 1.4L181 74l-1.4-4.6L175 68l4.6-1.4z"/></g></svg>`
}
