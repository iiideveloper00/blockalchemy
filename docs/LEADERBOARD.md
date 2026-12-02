# 每日與每週全球排行

排行榜預設關閉。啟用後，第一次打開每日挑戰時會查詢排行。每日與每週挑戰完賽後會顯示名次與百分位，工坊每日挑戰卡右上角會顯示今日名次。可從每日挑戰卡的選單、結算名次或每週異變詳情的獎牌開啟榜單。靶心按鈕會跳到自己的成績，骰子可重抽字庫暱稱。

每週固定配方採台灣時間週一的日期作為週次。從工坊的每週異變圖示進入，選「挑戰異變」開局。同週的種子、煉金師、火候、觸媒池與異變固定。每日榜使用既有每日配方，包含當天活動規則。台灣時間每日 00:00、每週一 00:00 開新榜，前一榜保留 10 分鐘提交寬限。每個裝置每榜保留最高分。平手依匿名 ID 的 Redis 排序取得穩定名次。

## 在 Vercel 啟用

1. 在 Vercel Dashboard 選擇團隊，進入 Marketplace，找到 **Upstash for Redis**。依介面選擇免費方案。
2. 把 Redis 資源連到 `blockalchemy` 專案以及要啟用的環境。整合會加入 REST URL 與可寫入的 REST token 環境變數。
3. 在專案環境變數頁確認有一組完整配對。支援 `KV_REST_API_URL` 與 `KV_REST_API_TOKEN`，或 `UPSTASH_REDIS_REST_URL` 與 `UPSTASH_REDIS_REST_TOKEN`。
4. 從 Dashboard 重新部署該環境。Vite 在建置時只檢查兩種 REST URL 環境變數是否有任一值，前端產物只會取得啟用布林值。REST URL 與 token 由伺服器使用。完成一局每日挑戰後回到工坊，名次會顯示在每日挑戰卡右上角。

[Vercel Marketplace 的 Upstash for Redis](https://vercel.com/marketplace/upstash/upstash-kv) · [Vercel 連接儲存資源說明](https://vercel.com/docs/marketplace-storage)

## 關閉或保留資料

從專案移除 Upstash Redis 整合連線及殘留的兩組排行環境變數，再重新部署。兩個 REST URL 均未設定時，建置會省略排行分包，瀏覽器也不會呼叫排行 API。如果建置時已有 URL，但伺服器缺少完整配對，API 回應 `503 {"enabled":false}`，啟用版的遊戲會收起排行入口。只要 Redis 資源仍存在，已儲存的每日榜在關榜後保留 30 天，週榜保留 60 天。專案管理者可在 Upstash 管理儲存資源的保留或刪除。

## 資料與驗分

- 瀏覽器產生匿名裝置 UUID 與暱稱索引。暱稱從固定中英文字庫組合，公開排行只顯示排名、角色、字庫暱稱及分數。
- 提交包含該局種子、逐關分數與操作。伺服器以既有遊戲核心逐步重算，確認配方、合法操作及完賽狀態。Redis 保存裝置 UUID、角色、暱稱索引與最佳分數，操作供當次驗分。
- API 處理連線所提供的 IP，以每日輪替密鑰做 HMAC。每個雜湊每分鐘最多查詢 60 次與提交 10 次，兩者分開計數，跨每日與週榜共用各自的額度。超過上限回 429 與 `Retry-After`。Redis 只保留有效期 60 秒的雜湊計數。
- 離線或遇到限流時，待送成績存在使用中的瀏覽器。恢復連線或到達伺服器指定的重試時間才補送，過了開榜期限會移除。Service worker 對 `/api/` 只用網路。

## 免費額度估算

Upstash Redis 免費方案提供每月 50 萬命令、250 MB 儲存及 10 GB 流量。一次完賽前後各查榜一次，約用 7 次 REST 呼叫，包含查榜與提交的限流計數。以每局 **30 條命令**估算 Lua 腳本內的讀寫量，約 **16,600 局／月**，平均 550 局／日。單獨瀏覽榜單、重抽暱稱及重試也會消耗額度。請以 Upstash Dashboard 用量為準。 [Upstash Redis 定價與免費額度](https://upstash.com/pricing/redis)

## 本機測試

在第一個 PowerShell 終端啟動記憶體版 Redis REST 和 Node HTTP API。加上 `-- --disabled` 可測 503。

```powershell
npm.cmd run dev:leaderboard
```

在第二個終端設定僅供啟用旗標使用的假 URL，以及 Vite 代理。假 URL 不需要可連線，代理會將請求交給本機測試 API。使用預覽時，先以同樣的旗標重新建置。

```powershell
$env:KV_REST_API_URL = 'https://local-rank-fixture.invalid'
$env:BLOCKALCHEMY_RANK_PROXY = 'http://127.0.0.1:4388'
npm.cmd run dev -- --host 127.0.0.1
# 或執行 npm.cmd run build，再執行 npm.cmd run preview -- --host 127.0.0.1
```

`npm.cmd run qa:leaderboard` 會自行產生啟用與停用兩份本機建置，使用專案固定 Chrome profile 驗證排行與停用版的網路請求。重啟本機測試伺服器會清空記憶體排行。

## 函式原始碼與打包

排行函式的 TypeScript 入口在 `src/server/leaderboardEntry.ts`。Vercel 從 `api/leaderboard.js` 載入由 esbuild 產生的單檔 Node ESM 函式。它在執行時讀取 Redis 環境變數。修改排行函式或共同核心後，執行 `npm.cmd run api`，將產物與來源一併納入版本控制。

- `npm.cmd run build` 會重新產生函式。
- `npm.cmd test` 會逐位元組比對現有函式與重新打包結果，並掃描啟用及停用版前端產物中的測試憑證。
- `npm.cmd run qa:api` 由純 Node 直接匯入 `api/leaderboard.js`，驗證停用回傳 503 JSON 及啟用時使用本機假 Redis 完成一次有效提交與查詢，也檢查打包時的測試憑證是否出現在產物。
