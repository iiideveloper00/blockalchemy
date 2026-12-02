# 任務單 R19 — 換成遊戲字體（源泉圓體）＋遊戲感標題字

**派工者**：監督者 Claude　**日期**：2026-12-02　**執行**：Codex（gpt-6.2-sol, medium, Fast）

## 背景
使用者回饋：「**字體要改成遊戲的字體**」。目前介面用系統字型：內文是 system-ui／微軟正黑，標題與按鈕是新細明體／宋體這類明體。看起來像文件，不像遊戲。

監督者已選定字型，並放在 `fonts-src/`：**源泉圓體 2 台灣字形版（GenSenRounded2 TW）v2.100**，授權為 SIL OFL 1.1，附 `SIL_Open_Font_License_1.1.txt`。
- 這是以思源黑體為基礎的圓體，有台灣標準字形和多種字重，適合手機遊戲介面。
- 已放入 R（Regular）、M（Medium）、B（Bold）、H（Heavy）四個字重。
- 原始 OTF 每個約 16 MB，已加入 `.gitignore`，**不要提交原始檔**。

AGENTS.md 第 4 條已更新，允許這套字型。

## A. 字型管線
1. 新增 `npm.cmd run fonts`：用 Node 子集化產生 woff2 到 `public/fonts/`，再把授權檔複製到 `public/fonts/OFL.txt`。
   - 工具建議用 devDependency `subset-font`（harfbuzz wasm）。不要全域安裝，也不要用 Python。
   - 字元集從實際字串收集：`src/i18n/` 全部字串、活動 JSON、試煉名稱、暱稱字庫、ASCII 可列印字元、全形標點、數字。
2. 產物要提交到 git，Vercel 建置時**不重新子集化**，因為那邊沒有原始 OTF。
   - 另加單元測試：掃描 i18n 與資料檔的所有字元，確認都在已提交的字元清單內（例如 `public/fonts/charset.txt`）。
   - 這樣以後新增字串卻忘了重跑 `fonts` 時，測試會失敗並提示重跑。
3. `@font-face` 用 `font-display: swap`，並用 `unicode-range` 或分檔控制首次下載量。
   - **首頁首次呈現下載的字型 ≤ 450 KB**，全部字型總和 ≤ 1.3 MB。
   - 主要字重用 `<link rel="preload">`，service worker 要預快取，離線可用。
   - 系統字型留作後備，給玩家自訂暱稱裡的罕用字用。
4. 字重分工由你決定，但要有清楚層次。建議：內文用 M；按鈕、標題、分頁用 B；分數、連擊、大數字和遊戲標題用 H。若某字重只用在少數字串（例如 H 只用於標題與數字），請只為那些字元另外子集化，以節省大小。
5. 數字對齊：確認字型有沒有 `tnum`。沒有的話，分數、計時、星砂等會跳動的數字要用固定寬度方式處理，不能在計分時左右抖動。

## B. 全面套用
6. 移除所有明體、宋體、Georgia、`serif`、`system-ui` 字型宣告，全部改用遊戲字型變數（例如 `--font-ui`、`--font-display`、`--digits`）。範圍包括 `style.css`、`atlas.css`、`festival.css` 與所有新舊 CSS。
7. **Canvas 文字也要換**：棋盤數字、高光、分享圖卡、回放短片、工坊明信片、挑戰 QR 圖卡等。
   - 繪製前先 `await document.fonts.load(...)`，確保匯出的圖片用的是遊戲字型。
   - 載入失敗時仍可用後備字型完成，不能卡住。
8. **遊戲感標題字**：首頁「方塊煉金術」、過關／勝利／對決結算的大字、連擊字樣，改成 H 字重。
   - 效果：金色漸層填色、深色描邊（`-webkit-text-stroke` 或 `paint-order`）、柔和投影。
   - 要清楚易讀、在深色背景上有立體感；英文版的 BLOCKALCHEMY 也一致。
9. `og.png` 與商店素材目前用向量題字，可以維持不改。若改用字型產生，必須在 Node 端載入同一套字型，**不能依賴主機字型**。

## C. 順手修（監督者在正式版發現）
10. 在 360×600 這類矮螢幕上，R18b 之後的首頁工坊插圖左右多出暗色邊帶，看起來比 R17 小一圈。請讓插圖在 360×600 到 430×932 之間都填滿拱形框寬度，使魔與地板仍不被裁掉。附改前／改後截圖。

## 驗收標準
- [x] typecheck／test／build 通過，字元覆蓋測試通過，主控台 0 錯誤。初始 JS gzip ≤ 70 KB，並寫出實測數字（字型不計入 JS）。
- [x] 實測首頁首次呈現的字型下載量 ≤ 450 KB、全部字型 ≤ 1.3 MB，寫出每個檔案的大小。離線（service worker）重新載入仍顯示遊戲字型。
- [x] `document.fonts` 確認首頁、遊玩、商店、結算畫面實際使用遊戲字型，不是後備字型。寫一個瀏覽器檢查：逐畫面列出計算後的字型與 `document.fonts.check()` 結果。
- [x] R09 稽核在 360×640、繁中與英文都要跑：溢出、截斷、小於 44 px、重疊皆為 0。換字型後字寬會變，特別注意按鈕與分頁文字。
- [x] 截圖 `docs/screenshots/r19-*.png`（390×844），每張都要有**改前／改後**：首頁、遊玩 HUD（連擊）、過關結算、商店、工坊佈置、分享圖卡。另附矮螢幕首頁的改前／改後。
- [x] `public/fonts/OFL.txt` 存在。設定的「關於」加入一行字型授權說明，例如「字型：源泉圓體（SIL OFL 1.1）」，以圖示為主、文字精簡。
- [x] 不影響亂數與計分，`RULES_VERSION` 維持 3。不能改壞 R02–R18，`qa:navigation` 必須通過。
- [x] 遵守 AGENTS.md：Chrome 一律用固定持久 profile `.chrome-profiles/worker-1`／`worker-2`，以 `context.close()` 正常關閉；**不 commit／push／部署**；不提交 `fonts-src/*.otf`。

## 完成回報（由 Codex 填寫）

- 介面採用源泉圓體 2 台灣字形 v2.100。M 用於內文和小計數，B 用於按鈕、分頁和一般標題，H 用於首頁、過關、通關、對決結算、連擊與大分數。主要標題使用金色漸層、深色描邊和柔和投影。畫面新增文字限於設定「關於」的一行字型授權。授權檔與監督者提供的原始授權檔一致。[SIL OFL 1.1](../../public/fonts/OFL.txt)
- `npm.cmd run fonts` 從繁中與英文 i18n、活動和試煉資料、暱稱字庫、ASCII 及全形標點收集字元。M、B 各分成首頁與延後載入兩份，以 `unicode-range` 切分，H 只收標題與數字所需字元。三個首頁字型預載，五個 WOFF2 隨 service worker 安裝預快取。正式建置使用工作區內已產生的 WOFF2，原始 OTF 留在 `fonts-src/`。
- 棋盤標記、回放與高光演出、工坊明信片、成績圖卡及挑戰 QR 圖卡共用遊戲字型。匯出會先等待用到的字重，載入失敗或等待滿 2 秒時可用後備字型完成。M、B、H 都沒有 `tnum`。瀏覽器量測每個數字在 100 px 下的寬度，M 為 57 px，H 約 60.9 px。B 的「1」窄一個字型單位，因此分數、連擊、步數、計時、金幣與星砂等變動計數使用 M 或 H。
- 矮螢幕的首頁拱框以垂直壓縮完整保留插圖、地板與使魔。360×600 的插圖由 **200.4 px** 加寬至 **324 px**，填滿拱框內寬。360×640、390×844、430×932 的實測插圖寬各為 324、354、394 px，也都填滿拱框。回訪提示移到上緣，讓下方的使魔選擇可完整操作。

### 驗收數據

- `typecheck`、`test`、`build`、`qa:navigation`、`qa:fonts` 及 `qa:audit -- r19` 通過。Vitest 共 16 個檔案、518 項測試，含字元覆蓋與舊版好友挑戰。規則版本為 **3**。
- 初始 JS 共 23 個檔案，gzip 合計 **69,159 bytes**，改前為 69,062 bytes。繁中與英文首頁首次呈現各下載 **191,628 bytes** 的 WOFF2。首次呈現的下載量以冷啟動頁面的字型回應量測，service worker 的閒置預快取包含全部五個檔案。[改前量測](../audit/r19-fonts-before.json) · [改後量測](../audit/r19-fonts-after.json)
- 字型檢查在首頁、遊玩、商店、過關結算與離線首頁共做 20 次探測，`document.fonts.check()` 均為 `true`，Chrome 回報實際繪製的是 GenSenRounded2 TW 的 M、B 或 H。關閉測試伺服器、停用 HTTP 快取並斷網後，首頁重新載入仍使用遊戲字型。分享圖卡與 1080×1350 工坊明信片均可解碼。字型檢查、導覽和 R09 稽核的主控台錯誤均為 **0**。[逐畫面字型結果](../audit/r19-fonts-after.json)
- R09 在 360×640 檢查繁中、英文各 100 個畫面狀態。溢出 **0**、截斷 **0**、小於 44 px **0**、重疊 **0**。導覽測試通過 44 個返回案例與 8 個離線入口，離線快取含 54 個 JS 區塊。[R09 稽核](../audit/r19-layout.json) · [導覽結果](../audit/navigation.json)
- R11 回放驗證也通過。實際匯出的 MP4 為 720×1280、7.131 秒、780,333 bytes，分數字形與 H 字重的參考畫面重疊率為 99.47%，WebM 備援亦完成。四倍 CPU 降速下，靜態和動態拖曳的影格間隔 p95 均為 16.8 ms。

| WOFF2 | 大小（bytes） |
| --- | ---: |
| `ui-medium.woff2` | 76,764 |
| `ui-medium-extra.woff2` | 178,396 |
| `ui-bold.woff2` | 77,640 |
| `ui-bold-extra.woff2` | 181,168 |
| `display-heavy.woff2` | 37,224 |
| **合計** | **551,192** |

### 前後截圖

| 畫面 | 尺寸 | 改前 | 改後 |
| --- | --- | --- | --- |
| 首頁 | 390×844 | [改前](../screenshots/r19-before-home.png) | [改後](../screenshots/r19-after-home.png) |
| 遊玩 HUD（連擊） | 390×844 | [改前](../screenshots/r19-before-play.png) | [改後](../screenshots/r19-after-play.png) |
| 過關結算 | 390×844 | [改前](../screenshots/r19-before-clear.png) | [改後](../screenshots/r19-after-clear.png) |
| 商店 | 390×844 | [改前](../screenshots/r19-before-shop.png) | [改後](../screenshots/r19-after-shop.png) |
| 工坊佈置 | 390×844 | [改前](../screenshots/r19-before-workshop.png) | [改後](../screenshots/r19-after-workshop.png) |
| 分享圖卡 | 390×844 | [改前](../screenshots/r19-before-share.png) | [改後](../screenshots/r19-after-share.png) |
| 矮螢幕首頁 | 360×600 | [改前](../screenshots/r19-before-home-short.png) | [改後](../screenshots/r19-after-home-short.png) |

### 範圍與後續

- 本輪採用 M、B、H 三個字重，社群預覽與上架素材沿用向量題字。README 與 CHANGELOG 已更新，交付留在工作區供監督者驗收。Chrome 全程使用指定的固定 profile，以 `context.close()` 關閉。
- 原字型缺少數學下取整括號 `⌊⌋` 和六個鍋主裝飾符號 `⌛▰☾✥❄⬡`。這些符號和玩家自訂暱稱中的罕用字由系統字型後備。
- 建議下一步由監督者試玩 360×600 首頁和 iOS 加入主畫面後的離線重開。
