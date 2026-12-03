# Google Play 資料安全表單草稿

以正式版**開啟連線排行**為前提。只要任一發行中的版本或區域會傳送資料，送出時一併核對涵蓋範圍。核對實際主機、Redis 營運設定及 Play Console 顯示的題目。

| 題目或資料類型 | 建議填法 | 程式依據 |
| --- | --- | --- |
| 是否收集指定資料類型？ | 是，裝置或其他 ID 及應用程式活動。 | `src/ui/leaderboard.ts` 產生匿名 UUID，查詢個人名次及送分時送出。 |
| 裝置或其他 ID | 收集、用途為應用程式功能與防詐欺／安全。UUID 隨機產生。伺服器也衍生每天輪替的 IP 與裝置雜湊，用於限制查詢、送分與每日新增裝置。 | `src/ui/leaderboard.ts`、`src/server/leaderboard.ts`、`src/server/leaderboardStore.ts` |
| 應用程式活動 | 建議申報遊戲互動與成績。伺服器重播角色、分數、操作與約略間隔。固定字庫暱稱索引、角色、分數會進榜。完整操作與間隔只在請求處理時使用。 | `src/core/ranking.ts`、`src/core/leaderboardReplay.ts`、`src/i18n/leaderboard.ts`、`src/server/leaderboard.ts` |
| 是否只暫時處理？ | 裝置 ID 與進榜活動填否。每日榜 31 天、每週榜 67 天。限流衍生雜湊最多 24 小時，刪除防重送雜湊最多 8 天。 | `src/core/leaderboardReplay.ts`、`src/server/leaderboard.ts` |
| 收集是否必須？ | 若上線設定維持目前行為，建議對排行資料保守填必須。連線且排行啟用時，開啟每日、每週或設定會查詢服務，符合條件的成績會自動送出。目前沒有排行退出開關。 | `src/main.ts`、`src/ui/leaderboard.ts` |
| 是否分享？ | 建議填否，前提是代管主機與 Redis 依契約只按指示處理，公開榜只含字庫暱稱、角色與成績。使用者自行分享好友連結是玩家主動發起。上架時確認公開榜與代管安排符合 Play 例外定義。 | `src/server/leaderboard.ts`、`src/server/leaderboardStore.ts`、`src/main.ts` |
| 資料傳輸是否加密？ | 正式公開站與 Redis REST 皆設定 HTTPS 後填是。 | `android/twa-manifest.json`、`src/server/leaderboardStore.ts` |
| 是否可要求刪除？ | 是。「設定 → 刪除排行資料」用目前 UUID 刪除榜單紀錄後換發 UUID。保存資料也會依 TTL 到期。 | `src/ui/leaderboard.ts`、`src/server/leaderboard.ts`、`src/server/leaderboardStore.ts`、`public/privacy.html` |
| 帳號、登入與刪除帳號 | 無帳號。資料刪除走遊戲內設定。 | `src/core/journal.ts`、`src/ui/leaderboard.ts` |
| 其餘資料類型 | 依目前程式勾選無。好友分享使用自填或預設的署名，透過玩家主動傳送的連結分享。進度、設定與好友紀錄存本機。 | `src/core/challenge.ts`、`src/core/journal.ts`、`src/main.ts` |
| 隱私權政策 | 以正式網域下的 `/privacy` 填表。檢查實際代管平台的日誌與保存設定是否另需揭露。 | `public/privacy.html`、`vercel.json` |
