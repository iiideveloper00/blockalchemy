import type { Settings } from '../core/profile'

const standard = [
  ['#ffae89', '#dd635a', '#7d3844'],
  ['#a0ebf4', '#4baac9', '#285979'],
  ['#a2f8c8', '#48b99c', '#266756'],
  ['#ffdf91', '#d4a04d', '#85552e'],
  ['#b5b5c8', '#787587', '#454255'],
]
const palettes = {
  standard,
  redGreen: [
    ['#ffdfae','#ee9943','#6c3707'], ['#a6d7ff','#387bc8','#142e61'],
    ['#ffbde7','#c16da4','#581e47'], ['#fff6ad','#e4d75f','#625814'], standard[4],
  ],
  blueYellow: [
    ['#ffcab9','#de6957','#671a26'], ['#affaea','#3ebca9','#0a4d50'],
    ['#ffe3ef','#d499b9','#6b3853'], ['#e1e8fd','#8993be','#303754'], standard[4],
  ],
}
export let palette = standard
export let forceMarks = false
export let contrastBoard = false
export function selectPalette(settings: Settings) {
  palette = palettes[settings.colors]
  forceMarks = settings.colors !== 'standard'
  contrastBoard = settings.highContrast
}
export const glyphs = ['△', '○', '◇', '☆', '×']
