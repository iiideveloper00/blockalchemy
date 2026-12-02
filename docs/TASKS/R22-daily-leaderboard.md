# 任務單 R22 — 每日挑戰全球排行（伺服器重播驗分，預設關閉）

**派工者**：監督者 Claude　**日期**：2026-12-02　**執行**：Codex（gpt-6.2-sol, medium, Fast）

## 背景
「每天都有理由回來」目前靠每日挑戰、任務和活動。最強的回訪動機，「今天我排第幾」，還沒有做。

排行需要一個資料庫，要由使用者自己在 Vercel 接上 Upstash Redis（免費方案）。**本輪先把整套做好，但沒有資料庫時完全隱藏**，不影響現有遊戲。資料庫接上、重新部署後就自動啟用。

設計重點：
- **防作弊靠伺服器重播。** 遊戲核心是決定性的，好友挑戰連結已經能編碼操作並重播，伺服器用同一套 `src/core` 重算分數，不相信客戶端送來的分數。
- **不收個資。** 匿名裝置 ID、遊戲內字庫產生的暱稱，不開放自由輸入名字，就不需要審核。
- **少字多圖。** 名次、獎牌、百分位環、煉金師頭像，不放說明句。

## A. 伺服器（Vercel Function）
1. 新增 `api/leaderboard.ts`（Node runtime，TypeScript），直接 import `src/core` 的解碼與重播邏輯。
   - `POST /api/leaderboard`：提交成績。
     - 內容：`{ board: 'daily' | 'weekly', key, token, device, name }`
       - `key`：台灣日期，例如 `2026-12-02`；或週次。
       - `token`：既有好友挑戰格式的編碼字串。
     - 伺服器解碼 `token`，**用核心重播操作算出分數**，再確認種子、角色、火候、異變都和當天或當週的官方設定一致。不符就拒絕。
     - 只接受當天，以及前一天的最後 10 分鐘寬限，避免換日邊界掉分。
     - 同一裝置在同一榜只保留最佳成績。
   - `GET /api/leaderboard?board=daily&key=…&device=…`：回傳前 50 名、該裝置名次與附近 ±3 名、總人數。
2. 儲存：Upstash Redis REST，用 sorted set。
   - 環境變數讀 `KV_REST_API_URL`／`KV_REST_API_TOKEN`（Vercel 整合預設名稱），或 `UPSTASH_REDIS_REST_URL`／`UPSTASH_REDIS_REST_TOKEN`。
   - **環境變數不存在時，回 `503 { enabled: false }`**，前端據此完全隱藏排行。
   - 用 `fetch` 呼叫 REST，不必加大型 SDK。
   - 每榜設定過期時間：每日榜 30 天，每週榜 60 天。
3. 安全：
   - 請求本文不超過 8 KB，操作數設合理上限。
   - 重播超過 200 ms 就中止並拒絕。
   - 每個 IP 雜湊每分鐘最多 10 次提交。雜湊用每日輪替的鹽，不保存原始 IP。
   - `device` 是客戶端產生的隨機 UUID，格式不符就拒絕。
   - 暱稱只接受字庫產生的 ID（例如形容詞索引＋名詞索引），伺服器端轉成文字，**不接受自由文字**。
   - 錯誤訊息不洩漏內部資訊。
   - `vercel.json` 若需要調整，`/api/*` 不可被 SPA 改寫或快取。Service worker 對 `/api/` 必須只走網路，永不快取。

## B. 前端
4. 排行模組放在分包裡懶載入，初始 JS gzip 仍 ≤ 70 KB。
   - 首次進入每日挑戰時，用 `GET` 探測是否啟用。結果在本次執行期間快取。
   - 未啟用或離線時，**畫面上看不到任何排行元素**，也沒有錯誤訊息或空殼。
5. 啟用時的畫面：
   - **每日挑戰結算**：名次大數字、前 10% 等百分位環。前三名用金銀銅獎牌圖示。名次上升時有數字滾動演出。
   - **排行頁**：從結算或首頁每日卡進入。每列顯示名次、煉金師頭像、暱稱、分數。自己那列高亮，並可一鍵捲到自己。
   - **首頁每日挑戰卡**：顯示今日名次小徽章，例如「#12」。
   - **暱稱**：第一次上榜時用字庫隨機產生，可以按骰子圖示重抽。只用字庫、不開放輸入。
   - 提交失敗（離線、限流）時，成績先排隊，恢復連線再送一次。玩家不會看到錯誤畫面，只看到小的雲端圖示狀態。
6. 每週異變也有週榜，結構相同。
7. 中英文 i18n。新字元要重跑 `npm.cmd run fonts`。

## C. 測試與本機驗收（不得執行 `vercel` 指令）
8. 單元測試，處理函式搭配記憶體版的假 Redis：
   - 合法提交被接受，名次正確。
   - 竄改分數、竄改操作、錯誤日期、錯誤種子或角色、超大請求、限流、無效 UUID、自由文字暱稱，都要被拒絕。
   - 未設定環境變數時回 503。
   - 同裝置只保留最佳成績。
   - 換日寬限期。
9. 寫一個本機測試伺服器，用 Node http 包住同一個處理函式，搭配記憶體假 Redis，讓 vite dev 或 preview 能代理 `/api`。
   - 用瀏覽器實測：啟用狀態下打完一局每日挑戰，看到名次、排行頁和首頁徽章。
   - 停用狀態下確認畫面完全沒有排行元素。
   - 離線狀態下成績排隊，恢復連線後補送。
10. 新增 `docs/LEADERBOARD.md`（繁中），寫給使用者看：
    - 如何在 Vercel 啟用：Marketplace → Upstash Redis（免費）→ 連到 blockalchemy 專案 → 自動加入環境變數 → 重新部署。
    - 收了哪些資料：匿名 ID、字庫暱稱、分數、操作。
    - 怎麼關閉：移除整合。
    - 免費額度估算。

## D. 順手做（R21 選配項）
11. 使魔對新角色的反應：
    - 開花時墨貓湊過去聞。
    - 爆炸時星梟炸毛。
    - 引信滿格時火苗精跟著變大。
    - 減少動態設定開啟時改成靜態表情。

## 驗收標準
- [ ] 以下都通過：
  - `typecheck`、`test`、`build`、`qa:navigation`、`qa:fonts`、`qa:text`
  - 字元覆蓋測試
  - 主控台錯誤為 0
  - 初始 JS gzip ≤ 70 KB
- [ ] 處理函式單元測試涵蓋第 8 項全部案例，回報列出案例和結果。
- [ ] 本機瀏覽器實測啟用、停用、離線補送三種狀態，附截圖：
  - `r22-result-rank.png`：結算名次
  - `r22-board.png`：排行頁
  - `r22-home-badge.png`：首頁徽章
  - `r22-disabled-home.png`：停用狀態，證明沒有排行元素
  - `r22-familiar-*.png`：使魔反應
  - 尺寸皆為 390×844
- [ ] 規則與亂數不變，`RULES_VERSION` 維持 3，舊好友挑戰樣本照舊重播。
- [ ] 正式部署時若沒有環境變數，遊戲行為與 R21 完全相同。以停用狀態的導覽測試和截圖證明。
- [ ] R09 稽核 360×640 繁中與英文：溢出、截斷、小於 44 px、重疊都是 0（含啟用狀態的新畫面）。
- [ ] 回報附上安全自查清單：輸入驗證、重播時限、限流、隱私、快取。
- [ ] 遵守 AGENTS.md：
  - Chrome 只用固定持久 profile（`.chrome-profiles/worker-1`／`worker-2`），以 `context.close()` 正常關閉。
  - **不 commit／push／部署，不執行 `vercel` 指令**。
  - 字型只能來自 `fonts-src/`。
  - 不要建立任何雲端帳號或資料庫。

## 完成回報（由 Codex 填寫）

### 實作與決定

- 每日榜沿用既有官方每日配方，當天祭典由共用排程核對。週榜從工坊每週異變詳情啟動固定配方，週次以台灣時間的週一日期表示。週榜固定火候 0、完整觸媒池與由週種子選出的原八位煉金師，使用當週異變。兩榜在各自換榜後保留前一榜 10 分鐘的提交窗口。
- 客戶端記錄有效的遊戲操作，延伸好友挑戰封包格式至 4 作為排行驗分用。一般分享仍產生原先的封包格式，`RULES_VERSION` 維持 3。原有存檔可繼續遊玩，自 R22 啟動的排行局才具備完整操作記錄。
- 以各裝置最佳分數計算名次與百分位。平手依 Redis 的成員順序排列。同分的已驗證提交可更新字庫暱稱。待送佇列保留於瀏覽器，恢復連線或收到限流重試時間後補送。
- 墨貓、星梟與火苗精分別在開花、爆炸及引信充滿時反應。減少動態偏好啟用時顯示靜態姿勢。新文字使用專案既有 OFL 字型重建子集。
- 雲端上線與實際 Redis 連線驗收留給監督者。本輪在本機驗證，啟用與關閉步驟見 [全球排行說明](../LEADERBOARD.md)。

### 處理函式測試案例

| 案例 | 預期與結果 |
| --- | --- |
| 合法每日、每週及祭典每日提交 | 重播後回 200，日榜與週榜分開，回傳值等於核心計算分數 |
| 前 50 名、自己的第 55 名及附近名次 | 測試 65 人，前 50 名與附近第 52 至 58 名正確 |
| 同時提交不同分數，重抽暱稱 | 同裝置只留一筆最高分，同分有效提交更新暱稱 |
| 竄改總分、逐關分數、操作或結束狀態 | 重算封包校驗碼後仍回 422 |
| 錯種子、角色、火候、異變及活動配方 | 回 422 |
| 非法日期、已關榜、無效 UUID、自由文字或超界暱稱 | 回 400 |
| 有及無 `Content-Length` 的超大本文 | 均回 413 |
| 操作超過上限、重播到 200 ms | 拒絕；時限以可控時鐘驗證 |
| 同 IP 跨榜達到限流 | 前 10 次成功，第 11 次回 429，並帶重試秒數 |
| 上一日與上週提交寬限 | 台灣時間 00:09:59 可收件，00:10:00 拒絕 |
| Redis 環境變數缺少完整配對 | GET、POST 均回 `503 {"enabled":false}` |

### 安全自查

- [x] 限制 UTF-8 JSON 本文 8 KB、操作 900 筆。核對日期、UUID v4、字庫索引與固定封包欄位。
- [x] 以官方配方開始，重播路線、落子、商店、道具、時砂與事件。只接受完賽狀態，200 ms 時限涵蓋重播與救援搜尋。
- [x] 台灣日輪替的 HMAC 鹽搭配原子限流計數，Redis 限流鍵有效期 60 秒。
- [x] Redis 保存匿名裝置 ID、驗證後最高分、角色及暱稱索引。公開回應只含排行與顯示資訊，操作封包供當次重播使用。
- [x] API 回應一律 `Cache-Control: no-store`。Service worker 對 `/api/` 只走網路，Vercel 設定維持無 SPA 改寫。
- [x] 固定持久 Chrome profile，測試結束使用 `context.close()`。Git 歷史、遠端與雲端資源維持原狀。

### 瀏覽器截圖

所有截圖均為 390×844，資料來自本機測試站。

| 畫面 | 截圖 |
| --- | --- |
| 每日完賽名次、獎牌和百分位 | [結算](../screenshots/r22-result-rank.png) |
| 每日與每週榜、角色頭像、自己列高亮 | [每日](../screenshots/r22-board.png) · [每週](../screenshots/r22-weekly-board.png) |
| 啟用的首頁徽章、停用的日曆卡 | [有排行](../screenshots/r22-home-badge.png) · [停用](../screenshots/r22-disabled-home.png) |
| 離線保留本機結算與恢復連線後的名次 | [離線](../screenshots/r22-offline-queue.png) · [補送](../screenshots/r22-offline-resynced.png) |
| 墨貓聞花 | [動態](../screenshots/r22-familiar-sniff.png) · [靜態](../screenshots/r22-familiar-sniff-static.png) |
| 星梟炸毛 | [動態](../screenshots/r22-familiar-bristle.png) · [靜態](../screenshots/r22-familiar-bristle-static.png) |
| 火苗精變大 | [動態](../screenshots/r22-familiar-kindle.png) · [靜態](../screenshots/r22-familiar-kindle-static.png) |

### 已知限制與後續

- 真實 Upstash 帳戶與正式部署留待監督者啟用後驗收。本機測試涵蓋同一個 HTTP 處理函式及 Redis REST 介面。已核對 Vite dev、preview 代理與未配置時的 503。
- 停用探測仍會在 Chrome 主控台留下預期的 HTTP 503 網路診斷。應用程式本身不拋錯，畫面不顯示錯誤提示。
- 玩家重新安裝或清除網站資料後會產生新的匿名裝置 ID。舊紀錄保留到排行榜過期。

### 驗收與實測數字

| 項目 | 結果 |
| --- | --- |
| `npm.cmd run typecheck`、`npm.cmd test`、`npm.cmd run build` | 通過。19 個測試檔、634 個測試，其中排行 19 個。包含字元覆蓋與舊好友挑戰固定樣本 |
| 初始 JS gzip | 19 個初始檔案共 67,743 bytes。排行 JS 分包 3,938 bytes，進入排行流程才載入 |
| `npm.cmd run qa:fonts` | 通過。繁中、英文首頁各載入 191,628 bytes 自託管字型，離線首頁及四種手機尺寸通過，錯誤 0。[字型稽核](../audit/r22-fonts-after.json) |
| `npm.cmd run qa:navigation` | 通過。44 項返回流程、8 項離線入口，快取包含 53 個 JS 分包，錯誤 0。[停用環境導覽](../audit/r22-navigation.json) |
| `npm.cmd run qa:text` | 204 個繁中與英文畫面狀態，應用程式主控台錯誤 0。[文字稽核](../audit/r22-text-ranking.md) |
| R09 360×640 與新增排行畫面 | 原有畫面 200 組，加上啟用排行的繁中與英文畫面 10 組。溢出、截斷、小於 44 px 和重疊各為 0。[R09 報告](../audit/r22-layout.json) |
| `npm.cmd run qa:leaderboard` | 通過。每日 147 分、8 人中第 1 名，週榜 2,986 分。骰子重抽、跳到自己與停用時隱藏排行皆通過 |
| 離線與快取 | 完賽離線排入 1 筆，恢復連線補送 1 次後佇列清空。週榜可離線沿用原配方再玩。115 個快取項目中 `/api/` 為 0 |
| 本機重播時間與瀏覽器錯誤 | 每日補送樣本重播 0.53 ms。應用程式錯誤 0，另有 1 筆預期的停用 HTTP 503 網路診斷。[排行瀏覽器報告](../audit/r22-leaderboard.json) |

---

## R22b 監督者驗收回饋

監督者審過 `api/`、`src/server/`、`leaderboardReplay.ts` 與核心改動。重播驗分、限流、隱私、service worker 排除 `/api` 都正確。只修以下三點：

1. **停用時不要發出任何請求（必修）**
   - 現況：正式站沒有資料庫時，每次進每日挑戰都會打一次 `/api/leaderboard`，得到 503。Chrome 主控台會多一行「Failed to load resource 503」，也白白呼叫函式。
   - 要求：
     - 建置時由 `vite.config.ts` 讀取環境變數**是否存在**（`KV_REST_API_URL`／`UPSTASH_REDIS_REST_URL`），注入一個布林常數，例如 `__RANK_ENABLED__`。
     - **只能注入布林，絕不能把網址或 token 放進前端。** 加一個測試，掃描 `dist/` 確認沒有 token 或網址字樣。
     - 布林為 false 時，前端完全不載入排行模組，也不發請求。
     - 布林為 true 時，維持現有探測與降級流程。
   - 本機假 Redis 實測時，用環境變數打開這個旗標。
   - 使用者接上 Upstash 後本來就要重新部署，建置時就會讀到環境變數。請在 `docs/LEADERBOARD.md` 寫明這一點。
2. **GET 也要限流**
   - 每個 IP 雜湊每分鐘最多 60 次查詢，超過回 429，避免有人狂刷吃光 Upstash 免費額度。
   - 補單元測試。
3. **首頁名次徽章改成角標**
   - 現況：每日挑戰卡右邊多出一個獨立的「#1」小格，把卡片擠窄，看起來像另一顆按鈕。
   - 要求：改成貼在每日挑戰卡右上角的小角標，風格和底部任務的「0/3」角標一致，改用金色系，卡片寬度不變。

### 驗收
- [ ] 停用建置：瀏覽器開首頁、每日挑戰與結算，網路面板沒有任何 `/api/` 請求，主控台 0 錯誤（含網路錯誤）。
- [ ] 啟用建置（本機假 Redis）：名次、排行頁和角標正常。附 `r22b-home-badge.png`（390×844）。
- [ ] `dist/` 不含 token 或網址的測試通過，GET 限流測試通過。
- [ ] 以下都通過：
  - `typecheck`、`test`、`build`、`qa:navigation`、`qa:fonts`、`qa:text`
  - 初始 JS ≤ 70 KB
- [ ] 遵守 AGENTS.md：
  - 不 commit／push／部署，不執行 `vercel` 指令。
  - Chrome 只用固定持久 profile，以 `context.close()` 正常關閉。

### R22b 完成回報（由 Codex 填寫）

- Vite 在建置時只判斷 `KV_REST_API_URL` 或 `UPSTASH_REDIS_REST_URL` 是否有值，注入 `__RANK_ENABLED__` 布林值。停用版省略排行分包，也跳過每日、每週、結算及舊排行本機資料的探測。啟用版保留 API 探測與 503 降級。接上或移除整合後須重新建置。[啟用與關閉說明](../LEADERBOARD.md)
- GET 使用每日輪替的 IP HMAC 與獨立的每分鐘 60 次計數，跨日榜與週榜共用。超限回 429 與 `Retry-After`。POST 保留獨立的每分鐘 10 次額度。
- 今日名次改為每日挑戰卡右上角的金色角標。卡片維持原寬，角標不另外占一個按鈕。排行服務可用時，可從每日卡選單進入榜單或開始挑戰。[啟用版首頁角標，390×844](../screenshots/r22b-home-badge.png)
- 規則版本維持 3。瀏覽器只使用專案的固定持久 profile，測試結束以 `context.close()` 關閉。雲端整合與部署留由監督者執行。

| 驗收項目 | 結果 |
| --- | --- |
| 建置產物憑證掃描 | 掃描啟用、停用兩份 `dist/` 的所有檔案，兩組環境變數名稱、假 URL、主機名及 token 共 0 筆。只有啟用版含排行分包，兩種 URL 均可獨立打開旗標 |
| GET 限流 | 同 IP 的前 60 次查詢成功，第 61 次回 429，下一分鐘恢復。不同 IP 和同 IP 的 POST 可獨立使用 |
| 初始 JS gzip | 停用版 67,586 bytes，啟用版 67,744 bytes，均低於 70 KB |
| 停用版瀏覽器 | 帶入既有排行本機資料，從首頁開每日挑戰、實玩至結算。共 0 個 `/api/` 請求、0 個排行分包請求、0 個主控台錯誤，包含網路錯誤。[停用版首頁](../screenshots/r22b-disabled-home.png) |
| 啟用版本機假 Redis | 每日 147 分、名次第 1，週榜 2,986 分。結算與首頁都可開啟榜單。角標前後每日卡均為 174 px，左右欄仍各有兩張玩法卡。12 組中英文窄版畫面無溢出、截斷、過小按鈕或重疊。[瀏覽器紀錄](../audit/r22b-leaderboard.json) |
| 啟用版降級與離線 | 另用啟用版連到停用 API，驗證一次 503 後隱藏排行。離線完賽在恢復連線後補送一次，快取內 `/api/` 仍為 0 |
| `typecheck`、`test`、`build` | 通過。20 個測試檔、637 個測試，包含舊好友挑戰固定樣本、兩個建置旗標測試及 GET 限流測試 |
| `qa:navigation`、`qa:fonts` | 通過。44 項返回流程、8 項離線入口，字型與導覽主控台錯誤均為 0。[導覽紀錄](../audit/r22b-navigation.json) · [字型紀錄](../audit/r22b-fonts-after.json) |
| `qa:text` | 通過。204 個繁中與英文畫面狀態，主控台錯誤 0。[文字稽核](../audit/r22b-text-ranking.md) |

---

## R22c 正式環境函式啟動失敗（監督者在正式站發現）

R22b 已部署（commit 9d700c4）。遊戲本身正確地沒有發出任何 `/api/` 請求，但監督者手動呼叫 `GET /api/leaderboard` 時得到 **500 FUNCTION_INVOCATION_FAILED**。Vercel 執行紀錄如下：

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/var/task/src/server/leaderboard' imported from /var/task/api/leaderboard.js
runtime: nodejs26.x
```

**原因**：Vercel 把 `api/*.ts` 逐檔轉成 ESM JavaScript，不會打包。Node ESM 要求相對 import 帶副檔名，但專案的 `src/` 一律不寫副檔名，這是給 Vite 和 tsx 用的寫法。本機測試是用 tsx 跑，tsx 會自動補上副檔名，所以沒測出來。

### 要求
1. 讓函式在**純 Node ESM**（不經 tsx 或 Vite）下能載入。建議做法：
   - 用專案已有的 esbuild（Vite 的依賴，不要全域安裝），把伺服器入口打包成單一檔案 `api/leaderboard.js`，ESM 格式，平台 node。
   - 移除 `api/leaderboard.ts`，避免 Vercel 看到兩個同名入口。
   - 打包後的檔案**提交進 git**（Vercel 不重新打包），作法和字型一樣。
   - 新增 `npm.cmd run api` 產生這個檔案，`build` 時一併重新產生。
   - 加一個測試確認提交的檔案是最新的：重新打包後內容相同，否則測試失敗並提示重跑。
   - 若你有更簡單又可靠的做法也可以，但要說明理由。
2. **新增純 Node 冒煙測試**，必須用 `node` 執行，不能用 tsx：
   - 動態 `import('./api/leaderboard.js')`，取得 `default.fetch`。
   - 沒有環境變數時：GET 回 `503 { enabled: false }`，回應是 JSON。
   - 設定指向本機假 Upstash REST 伺服器的網址與 token 時：可以完成一次合法提交與查詢。假伺服器用 Node http 實作 Upstash REST 的 `EVAL`、`INCR` 等用到的指令。
   - 這個冒煙測試接進 `npm.cmd test`，或新增 `qa:api` 指令並在回報寫明。
3. 打包檔不得包含任何密鑰。重跑 R22b 的 `dist/` 掃描，再加上 `api/leaderboard.js` 的掃描。
4. 檢查 `api/` 底下沒有其他會被 Vercel 當成函式入口的檔案。共用模組若需要放在 `api/` 內，用底線開頭的資料夾，例如 `api/_lib/`。

### 驗收
- [ ] 純 Node 冒煙測試通過，停用與啟用兩種情境都要測。
- [ ] 以下都通過：
  - `typecheck`、`test`、`build`、`qa:leaderboard`
  - 初始 JS ≤ 70 KB
- [ ] 不 commit／push／部署，不執行 `vercel` 指令。

### R22c 完成回報（由 Codex 填寫）

- 將 TypeScript 入口移到 `src/server/leaderboardEntry.ts`。使用專案鎖定的 esbuild 0.28.2 打包為 Node ESM，部署目錄只有 `api/leaderboard.js`（66,369 bytes），唯一的 import 是 Node 內建的 `node:crypto`。原本的同名 TypeScript 入口已移出部署目錄。
- `npm.cmd run api` 和 `npm.cmd run build` 會產生同一份 JS。產物在工作區，供監督者與來源一併納入版本控制。`npm.cmd test` 開始前逐位元組比對重新打包結果。實測刻意修改產物會失敗並提示重跑 `npm.cmd run api`，還原後通過。
- `npm.cmd run qa:api` 以純 Node v24.19.0 直接匯入部署產物。停用 GET 回 503 JSON。啟用時，本機假 Upstash REST 處理限流、儲存和讀取，POST 與 GET 均回 200，查得 147 分、第 1 名。
- 函式於執行時讀取 `process.env`。以兩組假 Redis URL 和 token 重新打包後，位元組完全相同，產物沒有假 URL、主機名或 token。前端兩種建置也由既有測試重新掃描。
- 本輪驗證範圍為本機 Node 與固定持久 Chrome profile。正式站的 Node 26 啟動驗收交由監督者在重新部署後執行。遊戲規則版本維持 3。

| 驗收項目 | 結果 |
| --- | --- |
| `npm.cmd run typecheck`、`npm.cmd test`、`npm.cmd run build` | 通過。20 個測試檔、637 個測試 |
| 初始 JS gzip | 停用版 67,586 bytes，啟用版 67,744 bytes，均低於 70 KB |
| `npm.cmd run qa:leaderboard` | 通過。每日 147 分、週榜 2,986 分，離線補送一次。12 組窄版檢查結果為 0。停用版 API 請求、排行分包請求與主控台錯誤均為 0。Chrome 使用 worker-1 並以 `context.close()` 關閉 |
