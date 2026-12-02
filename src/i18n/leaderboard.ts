export const rankWords = {
  daily: ['每日排行', 'Daily rankings'],
  weekly: ['每週排行', 'Weekly rankings'],
  playWeek: ['挑戰異變', 'Play anomaly'],
  nickname: ['暱稱', 'Nickname'],
  shuffle: ['重抽暱稱', 'Roll nickname'],
  ownRow: ['我的名次', 'My rank'],
  top: ['前 {n}%', 'Top {n}%'],
  pending: ['等待上傳', 'Upload pending'],
  synced: ['已上傳', 'Uploaded'],
  empty: ['等待首位煉金師', 'Awaiting the first alchemist'],
} as const

const adjectives = [
  ['晨光', 'Dawn'], ['琥珀', 'Amber'], ['薄荷', 'Mint'], ['銀霜', 'Silver'],
  ['星夜', 'Starry'], ['流火', 'Ember'], ['碧玉', 'Jade'], ['暮雪', 'Snowy'],
] as const
const nouns = [
  ['墨貓', 'Cat'], ['星梟', 'Owl'], ['晶瓶', 'Vial'], ['芽苗', 'Sprout'],
  ['飛羽', 'Feather'], ['小鍋', 'Kettle'], ['水滴', 'Dewdrop'], ['彗星', 'Comet'],
] as const

export const nicknameCount = adjectives.length * nouns.length
export function nickname(id: number, lang: 0 | 1) {
  return adjectives[Math.floor(id / nouns.length)][lang] + (lang ? ' ' : '') + nouns[id % nouns.length][lang]
}
