export const trialRelicRules: Record<number, readonly [string, string]> = {
  21: ['消除後至少空出 32 格，倍率 +3。', 'Leave at least 32 empty cells on clear for +3 multiplier.'],
  30: ['剛好消出一條計分線時，倍率 ×1.75。', 'Score exactly one line for ×1.75.'],
}
export const chapters = [
  ['交叉星橋', 'Crossing Bridges'],
  ['純色泉眼', 'Prismatic Springs'],
  ['刻印花園', 'Etched Gardens'],
  ['化石礦脈', 'Fossil Veins'],
  ['鍋主之門', 'Keeper Gates'],
  ['共鳴星塔', 'Resonance Spires'],
  ['墜星瀑布', 'Falling Stars'],
  ['九宮天穹', 'Ninth Heaven'],
  ['雙印天儀', 'Twin Seals'],
] as const
export const goalNames = {
  lines: ['重力消線', 'Gravity lines'],
  duet: ['純淨線與清除全部石格', 'Pure line + clear all stones'],
  empty: ['清空棋盤', 'Clear the board'],
  burst: ['一手清線', 'Lines in one move'],
  score: ['累計得分', 'Reach the score'],
  pure: ['純淨線', 'Pure lines'],
  stone: ['清除石格', 'Clear stones'],
} as const
