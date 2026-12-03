# 每日與每週全球排行

排行預設關閉。部署環境有完整的 `KV_REST_API_URL` 與 `KV_REST_API_TOKEN`，或完整的 `UPSTASH_REDIS_REST_URL` 與 `UPSTASH_REDIS_REST_TOKEN` 時才啟用。由使用者建立資料庫，再由監督者設定變數並重新建置部署。只使用可寫 token。缺少完整組合時，正式前端不載入排行模組，API 回應 `503 {"enabled":false}`。

## 版本與時段

`RANK_VERSION = 1` 是採用 R23 觸媒合成後分數上限的首個競技版本。從這版開始，任何可能改變排行分數上限或排行提交格式的修改都遞增此值。Redis 榜單依版本、每日／每週與週期分開。遊戲規則仍使用 `RULES_VERSION = 3`。好友連結、試煉與現有重播沿用原本格式。

每日按台灣時間 00:00 換榜，每週在週一 00:00 換榜，前一榜緩衝 10 分鐘。影響排行的版本建議在台灣時間 **00:00 前後**部署，若同時影響每週榜，優先選週一。舊版提交收到 HTTP 409 與 `rank-update-required`，支援版本檢查的前端顯示更新圖示並透過既有 service worker 取得新版。暫存隊列會送出版本相同且尚在送分期限內的成績，版本不合則捨棄並顯示圖示。

## 送分、防刷與刪除

- 伺服器重播正式種子和操作並比對總分與每關分數。每筆最多 900 步，重播預算 200 ms。時間間隔以 100 ms 為單位，單步最多計 30 秒。放置間隔中位數至少 200 ms，總計至少 1.5 秒且每次放置平均至少 100 ms。這是明顯過快的篩檢，客戶端時間可偽造。
- 同一個每日輪替 IP 雜湊，每分鐘可送 10 次有效請求，每日最多讓 20 個不同 UUID 上榜。每日、每週共用上限。可用 `RANK_DAILY_DEVICE_LIMIT` 設定 1–100。個人 GET 每分鐘 60 次，公開前 50 名不含 UUID，也不耗個人查詢額度。
- 公開榜以 `public, s-maxage=30, stale-while-revalidate=60` 快取，個人榜、提交、刪除一律 `no-store`。送分回應當前個人名次。開榜時才刷新前 50 名、榜單總人數與附近名次，以減少每局 Redis 開銷。
- 個人資料可從「設定 → 刪除排行資料」雙重確認清除。API 會刪目前裝置在所有未到期版本的每日、每週資料，也相容開始分版前的 Redis 榜單。成功後清本機待送成績、換 UUID，舊 UUID 的雜湊最多保留 8 天阻擋延遲重送。榜單 TTL 依期間起始時間計算，每日 31 天、每週 67 天。公開快取約 30 至 90 秒後反映刪除。
- 榜單儲存 UUID、字庫暱稱索引、角色與分數。操作與節奏只在該次請求重播。伺服器暫存每日輪替的 IP 雜湊及裝置額度雜湊，個人 GET 計數 TTL 為 60 秒。詳見 `/privacy`。

## 容量

以下以本機假 Redis 走實際 REST API 測量。Lua 命令是各分支執行的 `redis.call` 數量。計費另加外層 EVAL 本身。舊流程為獨立限流、寫入及讀回完整前 50 名和附近名次。新流程將節奏通過的寫入併為單次 REST 請求。

| 情境 | 舊 REST / Lua 內命令 | R24 REST / Lua 內命令 | R24 Redis 計費命令 |
| --- | ---: | ---: | ---: |
| 首次或刷新榜首 | 3 / 12–13 | 1 / 7 | 8 |
| 普通上榜或刷新非榜首的成績 | 3 / 12–13 | 1 / 5 | 6 |
| 同分重抽暱稱 | 3 / 11–12 | 1 / 6 | 7 |
| 公開前 50 名，CDN 未命中且榜單已有資料 | 需個人 GET，2 / 5–8 | 1 / 3 | 4 |
| 公開前 50 名，CDN 命中 | 無 | 0 / 0 | 0 |
| 個人查榜，首個同分鐘請求，已有名次 | 2 / 8 | 1 / 6 | 7 |
| 個人查榜，同分鐘後續，尚未上榜 | 2 / 5 | 1 / 3 | 4 |

一般刷新成績的 Lua 命令從 12–13 降為 5，計費命令從 15–16 降為 6。榜首寫入另外有兩道 TTL 命令。榜首冷路徑是 8 道計費命令，與舊冷路徑的 16 道相差一半。暱稱重抽另外讀取原分數。實測以 Lua 分支的本機替身計數，正式 Redis 相容性與 CDN 命中率留待內測確認。[本機測量資料](audit/r24-rank-capacity.json)

估算每位 DAU 每天 1 局送分、1 次個人入口查詢、25% 開榜複查，並假設公開查榜有 80% CDN 命中率。以 **14 道計費命令／DAU／天** 預留小額重抽與重試，再用 30 天換算。不含儲存、流量、代管與突發尖峰費用。付費表列的是假設的命令預算，非固定方案的用量上限。

| 方案 | 30 天命令預算 | 約每日活躍玩家 |
| --- | ---: | ---: |
| Free 免費 | 500,000 | 1,190 |
| Pay as You Go，每月命令預算 US$10 | 5,000,000 | 11,904 |
| Pay as You Go，每月命令預算 US$50 | 25,000,000 | 59,523 |
| Pay as You Go，每月命令預算 US$100 | 50,000,000 | 119,047 |

公開價假設 Free 每月 50 萬命令，Pay as You Go 每 10 萬道命令 US$0.20。上架前由監督者核對計價與帳戶限制。[Upstash 計費文件](https://upstash.com/docs/redis/overall/billing) · [公開計價](https://upstash.com/pricing/redis)

## Play Integrity

保留為後續設計。由使用者建立 Google Cloud 專案、在 Play Console 連結應用程式並開啟 Play Integrity API，由監督者提供後端專用的最小權限驗證憑證。Android wrapper 需新增原生 Play Integrity 用戶端和受信任的訊息通道，在使用者送分時取得包含提交雜湊的完整性 token。伺服器先向 Google 驗證 token，核對套件 ID、Play App Signing 憑證、版本、時間與提交雜湊，再檢查 App／裝置完整性和防重放，最後跑既有重播。先觀測拒收率，再決定如何適用 Android 與普通瀏覽器。

涉及 `android/` wrapper、`src/ui/leaderboard.ts` 提交、`src/server/leaderboardEntry.ts` 憑證注入、`src/server/leaderboard.ts` 驗證及 `src/server/leaderboardStore.ts` 一次性記號。並補本機驗證替身、原生實機測試、資料安全表單與隱私政策。R24 只交付設計。

## 本機驗證

第一個終端執行 `npm.cmd run dev:leaderboard`。第二個終端設定下列假值，再執行 `npm.cmd run dev -- --host 127.0.0.1`。

```powershell
$env:KV_REST_API_URL = 'https://local-rank-fixture.invalid'
$env:KV_REST_API_TOKEN = 'local-build-only'
$env:BLOCKALCHEMY_RANK_PROXY = 'http://127.0.0.1:4388'
```

`npm.cmd run qa:api` 驗證獨立 Node ESM 產物。`npm.cmd run qa:leaderboard` 以本機 HTTP、假的 Redis REST、固定 Chrome profile 驗證瀏覽器及停用行為。`node_modules/.bin/tsx.cmd scripts/rank-capacity.ts` 重跑容量和節奏模擬。伺服器改動後以 `npm.cmd run api` 重新產生 `api/leaderboard.js`。
