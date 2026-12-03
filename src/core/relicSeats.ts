import type { Relic, Run } from './model'

export const relicSeat = (r: Run, index: number) => r.relicSeats?.[index] ?? index
export const relicAtSeat = (r: Run, seat: number) => r.relicSeats?.indexOf(seat) ?? seat

export function equipRelic(r: Run, item: Relic) {
  const seats = r.relicSeats
  if (!seats) {
    r.relics.push(item)
    return
  }
  // Fill the first vacancy and keep the score hooks in left-to-right order.
  const vacancy = seats.findIndex((seat, index) => seat !== index)
  const index = vacancy < 0 ? seats.length : vacancy
  seats.splice(index, 0, index)
  r.relics.splice(index, 0, item)
}

export function removeRelic(r: Run, index: number) {
  r.relics.splice(index, 1)
  r.relicSeats?.splice(index, 1)
}
