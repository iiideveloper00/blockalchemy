export function modeMiniature(mode: 'adventure' | 'trials' | 'zen') {
  const ink = '#e1c596'
  const art =
    mode === 'adventure'
      ? '<path fill="#58746a" d="m1 42 18-25 10 12 9-21 22 34Z"/><path d="m12 28 7-11 6 8m5-1 8-16 6 12"/><path d="M12 45q32-8 16-15t10-7" stroke-dasharray="2 3"/><path d="M39 16V3l14 3-14 5" fill="#c48c64"/>'
      : mode === 'trials'
        ? '<circle cx="30" cy="25" r="20" stroke-dasharray="1 4"/><path d="m7 37 13-19 13 9L46 8l9 14" stroke-dasharray="3 2"/>' +
          [
            [7, 37],
            [20, 18],
            [33, 27],
            [46, 8],
            [55, 22],
          ]
            .map(([x, y]) => `<path d="m${x} ${y - 4} 4 4-4 4-4-4Z" fill="#a8dcca"/>`)
            .join('')
        : '<path d="M34 5a13 13 0 1 0 13 17Q30 24 34 5Z" fill="#eccfa6"/><path d="M1 34q8-8 16-2t17-2 24-1M2 40q9-5 21-1t23-2m-37 8 8-1m15-8 9-1m8-26 1-3 1 3 3 1-3 1-1 3-1-3-3-1Z"/>'
  return `<svg aria-hidden="true" viewBox="0 0 62 48" width="56" height="46" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round">${art}</svg>`
}
