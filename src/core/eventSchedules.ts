import sakura from './events/sakura/schedule.json'
import lantern from './events/lantern/schedule.json'
import solstice from './events/solstice/schedule.json'
import type { Schedule } from './events/festival'

export const schedules: Schedule[] = [sakura, lantern, solstice].sort((a, b) => Date.parse(b.start) - Date.parse(a.start))
