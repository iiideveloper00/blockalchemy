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
  update: ['排行需要更新', 'Update required for rankings'],
  discarded: ['舊版成績已捨棄', 'Outdated score discarded'],
  delete: ['刪除排行資料', 'Delete ranking data'],
  deleteConfirm: ['刪除這台裝置的所有排行紀錄？', 'Delete all ranking records for this device?'],
  deleted: ['已刪除排行資料', 'Ranking data deleted'],
  deleteFailed: ['無法刪除，請再試一次', 'Deletion failed. Try again.'],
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
