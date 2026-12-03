# 任務單 R24 — 上架 Google Play 準備與全玩家競技排行

**派工者**：監督者 Claude　**日期**：2026-12-03　**執行**：Codex（gpt-6.2-sol, medium, Fast）

## 背景
使用者確定兩件事：

1. 遊戲之後會上架 **Google Play**。
2. 排行榜會變成**全玩家連線競爭**。

本輪先把「不需要任何帳號」就能做完的準備全部做好：

- Android 打包設定。
- 網站與 App 的綁定檔。
- 隱私權政策。
- Play 商店素材與表單草稿。
- 排行在「大量真實玩家」情境下的公平性、防刷、容量。

使用者之後自己開這些帳號（**你不要建立，也不要嘗試**）：

- Google Play 開發者帳號。
- 簽署金鑰。
- Upstash 資料庫。

設計方向延續「**少字多圖**」。新增的玩家可見畫面只放必要文字。

## 重要限制（本輪特有）
- **不要下載或安裝 JDK、Android SDK、Gradle**。不要執行 `bubblewrap init`／`bubblewrap build`，也不要用任何會把工具裝到專案資料夾外的指令，因為它們會寫到使用者家目錄。本輪只產出設定檔、腳本與文件，實際打包 .aab 由監督者之後另行處理。
- 不連線任何 Google、Upstash、Vercel 服務，不執行 `vercel` 指令。
- **首頁初始 JS gzip 只剩約 500 bytes 餘量**，目前 69,465／70,000。本輪新增的程式一律放延遲載入分包。若真的需要動首頁，先從既有首頁程式省出空間。結束時仍要 ≤ 70 KB。

## A. Android 打包準備（Trusted Web Activity）
1. 新增 `android/twa-manifest.json`，格式依 Bubblewrap，內容包括：
   - `packageId` 預設 `io.github.iiideveloper00.blockalchemy`。**這個值上架後永久不能改**，請在 `docs/PLAY_STORE.md` 醒目標示「上架前由使用者確認」。
   - `host` 為 `blockalchemy-six.vercel.app`。
   - `startUrl` 加上可辨識 TWA 的參數，例如 `/?src=twa`。
   - 名稱、主題色、導覽列色、背景色、圖示來源、`orientation: portrait`、`display: standalone`。
   - `enableNotifications: false`。
   - 版本號規則：`appVersionCode` 每次上架遞增。
   - `signingKey` 只放路徑與別名的佔位，不產生金鑰。
2. **網站與 App 綁定檔** `/.well-known/assetlinks.json`
   - 建置時從環境變數 `ANDROID_CERT_SHA256` 產生，可以是逗號分隔的多個指紋，因為 Play App Signing 和上傳金鑰各有一個。
   - 沒有這個環境變數時，**不要輸出這個檔案**，網站回 404 即可。
   - 確認 Vercel 以 `application/json` 回應、不被 SPA 改寫成 index.html、service worker 不攔截。
   - 加測試，涵蓋有指紋與沒指紋兩種建置。
3. **manifest 補強**
   - 圖示拆成 `any` 和 `maskable` 兩組，maskable 要有安全區留白，程式產生。
   - 加上以下欄位：
     - `description`
     - `categories: ["games","puzzle"]`
     - `screenshots`：至少 2 張直式，`form_factor: narrow`
     - `shortcuts`：每日挑戰，用既有圖示
     - `display_override`
   - 現有 iOS 啟動圖保留。
4. **TWA 情境的行為**
   - 偵測在 TWA 內執行時（`?src=twa` 加上 `document.referrer` 以 `android-app://` 開頭，記在 sessionStorage），隱藏所有「加到主畫面／安裝」的提示。
   - 確認 Android 返回鍵在各畫面的行為合理：從首頁返回時讓 App 正常退出，不要卡在歷史紀錄迴圈。這部分可以沿用 `qa:navigation` 的流程補一條 TWA 模擬。
   - 確認分享在 TWA 內仍可用。

## B. 隱私權政策與 Play 表單草稿
5. 新增靜態頁 `/privacy`（中英雙語，一頁兩段），用 `public/privacy.html` 或建置產生。
   - 不載入遊戲主程式，字型沿用自託管子集；若新增字元，重跑 fonts。
   - 內容依**實際程式行為**撰寫：
     - 本機存檔。
     - 排行啟用時傳送的資料：匿名裝置 UUID、字庫暱稱索引、角色、分數、操作紀錄。
     - 只在伺服器上暫存、做限流用的每日輪替 IP 雜湊。
     - 資料保存天數。
     - 沒有廣告、沒有分析追蹤、沒有帳號。
     - 刪除方式，見 C.10。
     - 聯絡方式先放 GitHub Issues 連結，**不要放任何 email**。
   - 遊戲內「關於 → 鎖頭」的隱私說明要連到這頁。
6. 新增以下文件：
   - `docs/store/data-safety.md`：Play「資料安全」表單逐題的建議答案，每題附上程式依據的檔案路徑。
   - `docs/store/content-rating.md`：分級問卷建議答案。
   - `docs/store/target-audience.md`：建議目標年齡與理由。因為有線上排行，建議 13 歲以上，最終由使用者決定。
7. **Play 商店素材**，全部程式產生，存到 `docs/store/play/`：
   - 512×512 圖示（32 位元 PNG）。
   - 1024×500 宣傳圖（feature graphic）。
   - 直式手機截圖 6 張，用實際遊戲畫面，涵蓋棋盤爆分、觸媒、合成、配方書、每日挑戰、好友挑戰。截圖範圍：最短邊 ≥ 1080，長寬比不超過 2:1。
   - 更新 `docs/store/listing.md`：
     - 中英文案加入觸媒合成與全球排行。
     - 短描述 ≤ 80 字元。
     - 完整描述 ≤ 4000 字元。
     - 寫上實際字元數。
8. 新增 `docs/PLAY_STORE.md`，寫成使用者照著做的上架清單，依序列出：
   - 確認 packageId。
   - 開 Play 開發者帳號。
   - 決定是否使用自訂網域，並說明 vercel.app 的風險。
   - 金鑰與 Play App Signing。
   - 設定 `ANDROID_CERT_SHA256` 後重新部署。
   - 由監督者打包 .aab。
   - 內部測試軌。
   - 填寫資料安全、分級、目標年齡。
   - 送審。

   每一步標明「使用者做」或「監督者做」。

## C. 全玩家競技排行強化
9. **規則版本與公平**
   - 新增 `RANK_VERSION` 常數，加在排行提交內容與 Redis 榜單鍵上。只要改動會影響排行得分上限（例如 R23 的合成），就必須遞增。
   - 伺服器只接受目前版本。舊版客戶端提交時，回一個明確的「需要更新」錯誤碼，前端顯示更新圖示，並沿用既有 service worker 的更新提示。未送出的成績保留到更新後再送，前提是版本相同，否則捨棄並顯示圖示。
   - 在 `docs/LEADERBOARD.md` 寫明：影響排行的改版，建議在台灣時間 00:00 前後部署。
   - 以 R23 的合成為例，設定好初始值並說明。
10. **刪除我的排行資料**：設定頁加一個按鈕，以垃圾桶圖示加短標籤呈現，二次確認。
    - 呼叫 `DELETE /api/leaderboard`，憑本機裝置 UUID 刪除該裝置在所有現存榜單的紀錄，然後換新的 UUID。
    - 伺服器端要有測試。
    - 隱私頁寫明這個方式。
11. **防刷與防機器人**（伺服器重播已防假分數，這裡處理「真分數但不是人玩的」與洗榜）
    - 操作紀錄加入粗略的每步時間間隔，用新的排行格式，舊格式依第 9 條處理。伺服器拒收明顯非人類的節奏，例如整局總時間或每步中位數低於合理下限。門檻用你自己的實測和 AI 模擬資料訂，寫在回報，並且要保守，不能誤殺快手玩家。
    - 同一個 IP 雜湊每日最多能讓 N 個不同裝置 UUID 上榜，N 自訂，預設 20。
    - 在 `docs/LEADERBOARD.md` 新增「Play Integrity」章節，只寫設計：需要使用者建立 Google Cloud 專案、伺服器端驗證流程、要改哪些檔案。**本輪不實作**。
12. **容量**：目前估算免費方案約 550 局／日，正式上架不夠用。
    - 查榜 GET 的前 N 名回應改成可被 Vercel CDN 快取，使用 `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`。個人名次查詢不快取。
    - 限流計數併入主要 Lua 腳本，同一次往返完成，不要另外多打 Redis。
    - 精簡腳本。在本機假 Redis 實測每局的 REST 呼叫數與腳本內命令數，並在 `docs/LEADERBOARD.md` 重寫容量表，列出免費方案和付費方案各可支撐多少每日活躍玩家。數字依 Upstash 公開計價寫明假設。
    - 目標：每局 Redis 命令數**降到目前的一半以下**。
13. 重新產生 `api/leaderboard.js`，`qa:api`、`qa:leaderboard` 都要通過，並補上新功能的測試：版本拒收、刪除、節奏拒收、裝置上限、快取標頭。

## D. 驗收標準
14. 以下指令全部通過，首頁初始 JS gzip ≤ 70 KB：
    - `npm.cmd run typecheck`
    - `npm.cmd test`
    - `npm.cmd run build`
    - `npm.cmd run qa:navigation`
    - `npm.cmd run qa:fonts`
    - `npm.cmd run qa:text`
    - `npm.cmd run qa:api`
    - `npm.cmd run qa:leaderboard`
15. 瀏覽器實測，使用持久 profile，以 390×844 截圖，存到 `docs/screenshots/r24-*.png`：
    - 隱私頁（中、英）。
    - 設定頁的刪除按鈕與確認。
    - 舊版提交時出現「需要更新」圖示。
    - 模擬 TWA 情境時，安裝提示已隱藏。
    - Play 素材縮圖總覽，一張拼圖。
16. 在本任務單底部寫「完成回報」：
    - 做了什麼。
    - 節奏門檻與依據。
    - 容量表。
    - 素材清單與尺寸。
    - 截圖連結。
    - 使用者待辦清單。
    - 沒做什麼、已知問題、建議下一步。
    - 更新 `README.md` 與 `CHANGELOG.md`。

## 完成回報

### 實作

- Android TWA 設定以 Bubblewrap 格式交付，沿用目前正式主機。建置從環境變數產生網站綁定檔，支援多張憑證。PWA 新增獨立遮罩圖示、安裝畫面預覽與每日挑戰捷徑，既有 iOS 啟動畫面保留。
- 設定「關於」的鎖頭連到不載入遊戲程式的中英隱私權政策。另附資料安全、內容分級、目標年齡草稿、上架清單與商店文案。
- 排行啟用條件是完整的 Redis REST 變數組合。採用獨立 `RANK_VERSION = 1`，包含 R23 觸媒合成。舊格式回 `409 rank-update-required`。更新沿用 service worker，待送成績按版本與榜期處理。遊戲規則維持 `RULES_VERSION = 3`，固定樣本繼續得到相同的好友、試煉、每日、每週和祭典重播結果。
- 設定可二次確認刪除各期榜單紀錄並更換 UUID。公開前 50 名可用 CDN 快取，個人資料一律不快取。

### 節奏與裝置

以 100 ms 為單位，每步最多計入 30 秒。放置間隔中位數至少 200 ms，累計至少 1.5 秒且至少為「放置次數 × 100 ms」。以 24 個每日種子的合法 AI 操作回放測試（11–125 次放置），固定餵入 0、100、200、300 ms 間隔時，前兩組全數拒絕，後兩組全數通過。瀏覽器驗收使用實際 UI 點放與拖曳，連續操作留至少 220 ms。成功補送的樣本有 14 次放置，放置間隔中位數 400 ms、全局 7.2 秒。這是保守的快速連點篩選，未用真人樣本做誤判率估計。預設每個 IP 雜湊每天 20 個不同裝置，每日榜與每週榜共用，營運可依共用網路的情況調高。[AI 與命令測量](../audit/r24-rank-capacity.json) · [瀏覽器排行驗收](../audit/r24-leaderboard.json)

### 容量

以本機假 Redis 驗證 REST 次數與 Lua 分支命令數。成功的一般送分由 3 次 REST、12–13 道 Lua 內命令降為 1 次 REST、5 道命令。榜首寫入含 TTL 是 7 道，同分重抽是 6 道。外層 EVAL 計費另加一道。以下用 30 天、每位玩家每天送 1 局與平均 14 道計費命令估算。

| 方案 | 每月命令預算 | 每日活躍玩家 |
| --- | ---: | ---: |
| 免費 | 500,000 | 1,190 |
| 按量付費 US$10 | 5,000,000 | 11,904 |
| 按量付費 US$50 | 25,000,000 | 59,523 |
| 按量付費 US$100 | 50,000,000 | 119,047 |

完整情境、快取假設及計價來源見 [排行營運文件](../LEADERBOARD.md#容量)。

### 素材

| 檔案 | 尺寸 |
| --- | --- |
| [商店圖示](../store/play/icon.png) | 512×512，32 位元 RGBA PNG |
| [宣傳主視覺](../store/play/feature.jpg) | 1024×500，JPEG |
| [棋盤爆分](../store/play/01-board.png)、[觸媒](../store/play/02-catalyst.png)、[合成](../store/play/03-fusion.png)、[配方書](../store/play/04-recipes.png)、[每日挑戰](../store/play/05-daily.png)、[好友挑戰](../store/play/06-friends.png) | 各 1170×2070，從遊戲畫面擷取 |
| [PWA 棋盤預覽](../../public/screenshots/board.png)、[PWA 合成預覽](../../public/screenshots/fusion.png) | 各 540×960 |
| [PWA 遮罩圖示 192](../../public/icon-maskable-192.png)、[PWA 遮罩圖示 512](../../public/icon-maskable-512.png) | 192×192、512×512 |

### 瀏覽器驗收截圖

- [隱私中文](../screenshots/r24-privacy-zh.png) · [隱私英文](../screenshots/r24-privacy-en.png)
- [設定刪除按鈕](../screenshots/r24-rank-settings.png) · [二次確認](../screenshots/r24-rank-delete-confirm.png)
- [排行更新提示](../screenshots/r24-rank-update.png) · [模擬 TWA 工坊](../screenshots/r24-twa.png)
- [Play 素材總覽](../screenshots/r24-play-overview.png)

### 驗收

- `typecheck`、`test`、`build`、`qa:navigation`、`qa:fonts`、`qa:text`、`qa:api` 和 `qa:leaderboard` 通過。Vitest 共 676 項。首頁入口與靜態預載在停用排行時為 69,442 bytes gzip，啟用時為 69,422 bytes，兩版均低於 70,000 bytes。字型只重新產生 WOFF2 子集。
- 固定持久 Chrome profile 驗證 TWA 返回、分享和安裝提示，停用排行建置的排行資源與 API 請求均為零。文字稽核覆蓋 204 個畫面狀態，排行在 12 個雙語窄版畫面無版面問題。[導覽](../audit/r24-navigation.json) · [字型](../audit/r24-fonts-after.json) · [文字](../audit/r24-text-ranking.md)

### 使用者待辦與未執行項目

- 使用者確認 packageId、網域、Play 開發者帳號、Play App Signing 與上傳金鑰，再決定啟用排行的資料庫方案及 Play 申報答案。
- 監督者取得憑證指紋後設定 `ANDROID_CERT_SHA256`，部署正式靜態頁與 API，打包並測試內部軌。實機核對 Digital Asset Links、Android 分享、按鍵、Redis 腳本和 CDN 命中。逐步分工見 [上架清單](../PLAY_STORE.md)。
- 這輪只交付 TWA 設定與網站端驗證，未安裝 Android 工具、建立帳號或金鑰、打包或部署。Play Integrity 只有設計。操作間隔為客戶端資料，能攔極快的回放，無法證明由真人操作。建議在內測先觀察節奏拒收與 NAT 裝置額度，再決定是否調整門檻或加入完整性驗證。

---

## R24b 監督者驗收回饋

監督者重跑了 typecheck、676 項測試、build 和 qa:api，全部通過，也逐張檢查了截圖與素材。設定、文件與排行強化都做得紮實。

需要修正的是**商店素材的「賣相」**和兩個畫面問題。Play 商店的截圖決定玩家會不會按下安裝，目前的截圖像除錯畫面，吸引力不夠。

1. **商店截圖重做（必修，最重要）**
   - 目前的問題：
     - 6 張都是原始畫面。
     - 其中 2 張被半透明遮罩蓋暗：觸媒資訊卡和合成演出。
     - 棋盤那張只有 119／300 分，沒有「爆分」感。
     - 好友挑戰那張把「星砂」顯示在名字的位置，看起來像錯字。
   - 改成**有框的宣傳截圖**，延續少字多圖：
     - 每張上方一句 4–8 字的大標題，例如「一手爆分」「觸媒改寫規則」「煉成賢者觸媒」「收集 12 配方」「每日全球排行」「寄挑戰書給好友」。
     - 標題下方是傾斜或放大的實際遊戲畫面。
     - 背景沿用遊戲的夜空與鍋爐色調，全部程式產生。
   - 畫面內容要挑**最精彩的瞬間**，可以用注入存檔或固定種子擺出來：
     - 爆分：多條同消、倍率數字飛出、分數滾到五位數以上。
     - 觸媒：觸媒依序閃光觸發的那一刻。
     - 合成：賢者觸媒升起，不要被遮罩蓋暗。
     - 配方書。
     - 排行：用本機假資料庫的啟用版建置，榜上有金銀銅獎牌和自己的名次。
     - 好友挑戰：逐關比分的結算畫面。
   - 中文、英文各一套，各 6 張，尺寸 1080×1920。
   - 宣傳主視覺 1024×500 加一句短標語，中英各一張。
   - 更新 `docs/store/play/` 和素材總覽拼圖。
2. **排行「需要更新」圖示壓到底部按鈕（必修）**
   - 在 `r24-rank-update.png`，右下角的更新圖示疊在底部第 5 顆按鈕上。
   - 請移到不會遮擋任何按鈕的位置，例如每日挑戰卡上，或頂列。
   - 用 390×844 和 360×640 各截一張確認。
3. **隱私頁好讀一點**：目前每種語言各是一整段長文。
   - 請拆成 5–6 個小標題段落：
     - 存在裝置的資料
     - 排行傳送的資料
     - 伺服器保存多久
     - 怎麼刪除
     - 我們不做的事（廣告、追蹤、帳號）
     - 聯絡
   - 每段用條列。內容不變，不放 email。
4. **R23 遺留：醞釀虛線太細**
   - 觸媒列下方的醞釀虛線，在 360 寬幾乎看不到。
   - 請加粗並加上流動光點，和醞釀完成時的金色實線一眼分得出差別。
   - 不能讓觸媒列變高擋到棋盤。

完成後同樣跑完整 8 項驗收，首頁 JS gzip ≤ 70 KB。在本任務單底部加「R24b 完成回報」，附截圖連結。

## R24b 完成回報

- **商店素材**　以程式繪製夜空、寶石與外框，搭配從遊戲擷取的中英畫面。兩套各六張 1080×1920 RGB PNG，分別呈現四線同消的 +143,013 分、觸媒連續觸發、賢者升起、十二條配方、每日榜前三名與自己的第 4 名，以及好友逐關比分。中英主視覺各一張 1024×500 JPEG，附各自的短標語。[素材清單](../store/listing.md#play-商店素材) · [雙語總覽](../screenshots/r24b-play-overview.png)
- **更新提示**　更新圖示在畫面上方有自己的版面空間。排行需要更新與 service worker 已有新版同時成立時共用同一個入口。[390×844](../screenshots/r24b-rank-update-390.png) · [360×640](../screenshots/r24b-rank-update-360.png)
- **隱私頁**　以原政策內容重新整理中英各六節。每節用條列呈現，保留 GitHub Issues 聯絡連結。[繁體中文](../screenshots/r24b-privacy-zh.png) · [English](../screenshots/r24b-privacy-en.png)
- **醞釀連線**　青色虛線加粗至 3 px，加上循環移動的亮點。減少動態時亮點靜止。驗證兩種狀態的棋盤位置與尺寸一致。[醞釀虛線](../screenshots/r24b-brewing-360.png) · [醞釀完成](../screenshots/r24b-brewed-360.png)

商店排行以本機假 Redis 產生。戰鬥與好友比分使用固定存檔，合成宣傳圖只在擷取時調淡背景遮罩。Android 實機與 Play 內測仍由上架流程處理。[上架清單](../PLAY_STORE.md)

### 驗收

- `typecheck`、`test`、`build`、`qa:navigation`、`qa:fonts`、`qa:text`、`qa:api` 和 `qa:leaderboard` 通過。Vitest 共 676 項，文字稽核覆蓋 204 個畫面。正式建置的首頁入口與靜態預載合計 69,465 bytes gzip，`RULES_VERSION` 維持 3。[導覽](../audit/r24b-navigation.json) · [字型](../audit/r24b-fonts-after.json) · [文字](../audit/r24b-text-ranking.md) · [排行](../audit/r24b-leaderboard.json)
- `qa:play-store` 驗證雙語素材尺寸、靜態隱私頁零遊戲程式、醞釀亮點及減少動態時的行為。排行更新提示在兩種尺寸均不與其他按鈕相交，底部按鈕仍可點擊。
