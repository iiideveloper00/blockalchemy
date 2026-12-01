import { itemFor } from '../ui/eventCatalog'
// Coordinates are shared by the canvas gems, tray miniatures and cabinet samples.
export const finishes = [
  'M9 19 21 9H63 M84 75l-8 10',
  'M2 62Q26 45 18 29T38 1 M4 72Q38 51 29 32T46 0 M64 98q-5-22 12-29t21-24',
  'M9 71 50 9 91 65 52 91Z M9 71l43 20-17-39 15-43 13 40 28 16 M35 52l28-3  -11 42',
  'M12 6l18 15-6 11 12 9m-12-9-15-2 M83 12 66 27l1 10-9 8m9-18 13 2 M26 93l12-23-13 6m13-6-2-15 M90 74l-12-7 2-13',
  'M0 34l21 9 14-18 18 9 21-25 M35 25l-8-17 M101 62l-23-1-19 23-23-4-13 22 M78 61l-3-18',
  'M10 24h13v13H10z M28 8h9v9h-9z M69 69h16v16H69z M51 83h9v9h-9z M76 37h6v6h-6z',
  'M4 66Q36 69 25 41T41 4 M8 75Q49 74 35 41T52 4 M84 40Q62 65 89 87 M89 32Q56 56 76 86',
  'M12 32q16-19 31-13M10 36q18-14 31-13 M56 75q20-1 34-19M55 82q22-1 37-21',
  'M5 73Q13 33 51 12 41 47 5 73 M13 57l16-8-1-15 M54 95q6-38 38-51-3 32-38 51 M65 78l13-6V61',
  'M8 22l18-10 16 10-16 10z M42 22l16-10 17 10-17 10z M26 32l16-10 16 10 M59 76l17-10 16 10-16 10z',
  'M21 12l2 7 7 2-7 2-2 8-2-8-7-2 7-2z M78 57l3 9 9 3-9 3-3 10-3-10-9-3 9-3z M42 16l2 3-2 3-2-3z M17 78l3-4 3 4-3 4z',
  'M6 60q28-51 71-42 M5 69q31-56 82-50 M11 75q34-50 80-50 M56 93q11-22 35-31 M65 94q10-14 26-20',
]
export const boardInks = [
  ['#131d2a', '#202d39', '#31434c'],
  ['#102621', '#19372e', '#305347'],
  ['#251c32', '#342741', '#50394f'],
  ['#122f36', '#18444b', '#427774'],
  ['#332719', '#473622', '#816643'],
  ['#211d3e', '#312d51', '#645a87'],
  ['#172b3b', '#243f50', '#597c84'],
  ['#302236', '#433044', '#865b73'],
]
export const boardEtch = [
  '',
  'M9 90q3-22 18-28-2 17-18 28',
  'M88 9l4 6-4 6-4-6z',
  'M5 77q13-11 24 0t24 0 M8 84q10-8 21 0',
  'M5 93l15-15h14 M8 85l11-11h8',
  'M9 9h15L9 24z M91 91H77l14-14z',
  'M8 77l13-16 12 16 M20 77l12-10 10 10',
  'M10 16q8 0 10 13-12-3-10-13 M10 12l20 23',
]
export const boardColors = (id: number) => boardInks[id] ?? itemFor(id)?.inks ?? boardInks[0]
export const boardPath = (id: number) => boardEtch[id] ?? itemFor(id)?.etch ?? ''
export const finishPath = (id: number) => finishes[id] ?? itemFor(id)?.etch ?? ''
export const surfaceSvg = (id: number) =>
  '<g transform="translate(1 1) scale(.16)" fill="none" stroke-linejoin="round" stroke-linecap="round">' +
  '<path d="' +
  finishPath(id) +
  '" stroke="#172633" opacity=".42" stroke-width="6"/>' +
  '<path d="' +
  finishPath(id) +
  '" stroke="#fff6d5" opacity=".88" stroke-width="2.5"/></g>'
