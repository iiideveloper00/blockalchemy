const paths: Record<string, string> = {
  duel: 'm3 3 4 1 11 13-2 2L4 7Zm18 0-1 4-5 5-2-2 4-6ZM9 14l2 2-4 4-2-2zm5 5 5-5m-14 0 5 5m6-1 4 4M7 18l-4 4',
  ghost: 'M4 20V11a8 8 0 0 1 16 0v9l-4-2-4 3-4-3Zm4-9h1m6 0h1',
  addHome: 'M3 3h18v18H3zM7 12h10m-5-5v10',
  download: 'M12 2v13m-5-5 5 5 5-5M4 17v4h16v-4',
  rod: 'M2 9h20v6H2zM7 9v6m5-6v6m5-6v6',
  chain: 'm8 8 3-3q5-4 8 0t-1 8l-4 4m1-5-4 5q-5 4-8-1t3-9l3-2',
  rock: 'm3 16 4-10 8-3 6 8-4 9H6zM7 6l5 5 9 0m-9 0 5 9',
  column: 'M9 2h6v20H9zM9 7h6m-6 5h6m-6 5h6',
  row: 'M2 9h20v6H2zM7 9v6m5-6v6m5-6v6',
  prism: 'm12 2 10 18H2zM6 17l6-10 6 10',
  crossing: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
  dice: 'm4 5 12-3 6 5-2 12-12 3-6-6zM4 5l6 5 12-3m-12 3-2 12M8 6h.1m5-1h.1m1 9h.1m3-3h.1m-4 6h.1M5 12h.1m1 5h.1',
  target: 'M21 12a9 9 0 1 1-9-9m5 10a5 5 0 1 1-6-6m1 5 8-8m-3 0h3v3',
  journal: 'M4 3h14l3 3v15H5q-2 0-2-2V6q0-2 1-3zm3 0v18m3-12 3-3 3 3-3 4z',
  cloud: 'M4 18a4 4 0 0 1-1-8 5 5 0 0 1 9-3 4 4 0 0 1 7 4 3.5 3.5 0 0 1 1 7ZM3 21h12',
  lines: 'M3 5h18M3 11h18M3 17h18M7 4v3m5-3v3m5-3v3M7 10v3m5-3v3m5-3v3',
  mult: 'm5 18 5-12m2 12 6-12m-14 5h16m-17 4h16',
  cell: 'M3 6l9-4 9 4v11l-9 5-9-5zM3 6l9 5 9-5m-9 5v11',
  metal: 'm12 2 2 6 7 1-5 5 1 7-5-3-6 3 1-7-5-5 8-1z',
  infinity: 'M12 12q-6-10-10-3-3 7 4 8 4 0 6-5 6-10 10-3 3 7-4 8-4 0-6-5',
  gemdust: 'm12 2 3 5-3 5-3-5zM4 11l2 3-2 3-2-3zm13 4 2-4 3 4-3 4zM5 21h12',
  mystery: 'M8 8a4 4 0 1 1 7 2q-3 2-3 5m0 4h.01',

  grand: 'M3 9h18M5 10q-2 10 7 11 9-1 7-11M3 12H1v3h4m16-3h2v3h-4M8 7l-2-3 4 1 2-4 2 4 4-1-2 3z',
  elite: 'm12 2 3 5 5-2-2 7H6L4 5l5 2zM4 14h16M6 15q0 7 6 7t6-7m-8 1 2 3 2-3',
  chest: 'M3 11V8q0-5 5-5h8q5 0 5 5v3zm0 2h18v8H3zm6-10v8m6-8v8m-5 1h4v4h-4z',
  camp: 'm3 21 17-4m-16 0 17 4M8 16q-5-4 1-10-1 4 2 4 3-3 2-8 9 9 4 14m-7 0q-1-3 3-6 0 3 2 5',
  omen: 'M2 12q10-13 20 0-10 13-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0m-3-9v2m0 14v2M3 5l2 2m14 10 2 2',
  citadel:
    'M2 21h20M4 20V10L2 8l3-5 3 5-2 2v4h3V6l3-5 3 5v8h3v-4l-2-2 3-5 3 5-2 2v10M9 20v-3l3-3 3 3v3M11 8h2',
  flask: 'M9 3h6m-5 0v6L4.6 18a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3L14 9V3M8 15h8',
  book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  star: 'm12 2 2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z',
  gear: 'm10 3 4 0 .6 2.5 2 .9 2.3-.9 2 3.4-1.8 1.7v2.8l1.8 1.7-2 3.4-2.3-.9-2 .9L14 21h-4l-.6-2.5-2-.9-2.3.9-2-3.4L5 13.4v-2.8L3.1 9l2-3.4 2.3.9 2-.9zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  sun: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'm14 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  x: 'm6 6 12 12M18 6 6 18',
  play: 'm8 4 12 8-12 8z',
  moon: 'M19 16A8 8 0 0 1 9 5a8 8 0 1 0 10 11z',
  award: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v5m-4 2h8',
  list: 'M9 6h11M9 12h11M9 18h11M3 6l1 1 2-3M3 12l1 1 2-3M3 18l1 1 2-3',
  gem: 'm12 2 9 8-9 12-9-12zM3 10h18M8 10l4 12 4-12-4-8z',
  stats: 'M4 20h17M6 16v-5m6 5V4m6 12V8',
  lock: 'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  check: 'm4 12 5 5L20 6',
  coin: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-8-4 3 4-3 4-3-4z',
  bag: 'M8 3h8l-2 4q7 6 6 11-1 4-8 3-7 1-8-3-1-5 6-11zM8 8h8',
  pause: 'M8 5v14m8-14v14',
  fire: 'M13 2q2 6 6 10 3 7-5 10 3-4-1-8-1 4-4 5l1 3q-8-2-6-9 1-3 5-7-1 4 1 5 4-3 3-9z',
  rotate: 'M4 10a8 8 0 1 1 1 8M4 4v6h6',
  drop: 'M12 2S5 10 5 15a7 7 0 0 0 14 0c0-5-7-13-7-13z',
  compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-6-5-2 7-5 3 2-7z',
  reflect: 'M12 2v3m0 3v3m0 3v3m0 3v2M3 18l6-12v12Zm18 0L15 6v12Z',
  frost: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9-5v6l4 2',
  leaf: 'M4 19Q1 6 20 3q1 18-14 15m-3 4L16 8',
  wand: 'm4 20 12-12 3 3L7 23zM6 3v6M3 6h6m8-5v4m-2-2h4',
  pot: 'M4 9h16M5 10q-3 10 7 11 10-1 7-11M3 12q-4 4 2 5m15-5q4 4-1 5M9 6q-2-2 0-4m5 5q3-2 1-5',
  sand: 'M6 3h12M6 21h12M7 4q0 5 5 8-5 3-5 8m10-16q0 5-5 8 5 3 5 8',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q5 4 0 8m3-11q7 7 0 14',
  shop: 'M3 9l2-6h14l2 6q-2 4-5 1-2 3-4 0-2 3-4 0-3 3-5-1zm2 3v9h14v-9M9 21v-6h5v6',
  share: 'M12 15V2m-5 5 5-5 5 5M5 12v9h14v-9',
  hand: 'M4 14l4 3V6q1-3 3 0v6-8q2-2 3 0v8-6q2-2 3 0v7-3q2-2 3 0v6l-3 6H9z',
}
export function icon(key: string, size = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (paths[key] ?? paths.star) +
    '"/></svg>'
  )
}
