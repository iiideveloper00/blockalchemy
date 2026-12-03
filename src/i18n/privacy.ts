export const privacy = {
  zh: {
    language: 'zh-Hant-TW', title: '隱私權政策',
    text: '方塊煉金術把進度與設定存在這台裝置。遊戲沒有廣告、分析追蹤或帳號。開啟連線排行時，查榜會傳送匿名裝置識別碼（UUID），上傳成績時也會傳送字庫暱稱索引、角色與分數、操作紀錄和約略的操作間隔。伺服器即時重播，榜單僅保存裝置 UUID、暱稱索引、角色和分數。伺服器以每日輪替的 IP 與裝置雜湊限流，最多暫存 24 小時，個人查榜計數會在 60 秒後到期。每日榜最多保存 31 天，每週榜最多 67 天。到「設定 → 刪除排行資料」可移除這台裝置的榜單資料並換發 UUID。舊 UUID 的雜湊最長會保留 8 天以阻止舊成績重送，公開榜快取可能延遲最多 90 秒。清除網站儲存空間可移除本機存檔，建議先刪除排行資料。',
    contact: '聯絡我們',
  },
  en: {
    language: 'en', title: 'Privacy Policy',
    text: 'Blockalchemy stores your progress and settings on this device. The game has no ads, analytics or accounts. When online rankings are enabled, personal rank lookup sends an anonymous device ID (UUID). A score submission also sends the preset nickname index, character, score, action log and approximate action intervals. The server replays the run and stores only the device UUID, nickname index, character and score on the leaderboard. For rate limiting, daily rotating IP and device hashes are held server-side for up to 24 hours. Personal lookup counters expire after 60 seconds. Daily boards are retained for up to 31 days and weekly boards for up to 67 days. Use Settings → Delete ranking data to remove rankings for this device and get a new UUID. A hash of the retired UUID may be held for up to eight days to block resubmissions. The public board cache may take up to 90 seconds to reflect deletion. To clear local saves, clear the site storage after deleting ranking data.',
    contact: 'Contact us',
  },
} as const
