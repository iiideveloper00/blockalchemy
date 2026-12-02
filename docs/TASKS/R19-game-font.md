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
- [ ] typecheck／test／build 通過，字元覆蓋測試通過，主控台 0 錯誤。初始 JS gzip ≤ 70 KB，並寫出實測數字（字型不計入 JS）。
- [ ] 實測首頁首次呈現的字型下載量 ≤ 450 KB、全部字型 ≤ 1.3 MB，寫出每個檔案的大小。離線（service worker）重新載入仍顯示遊戲字型。
- [ ] `document.fonts` 確認首頁、遊玩、商店、結算畫面實際使用遊戲字型，不是後備字型。寫一個瀏覽器檢查：逐畫面列出計算後的字型與 `document.fonts.check()` 結果。
- [ ] R09 稽核在 360×640、繁中與英文都要跑：溢出、截斷、小於 44 px、重疊皆為 0。換字型後字寬會變，特別注意按鈕與分頁文字。
- [ ] 截圖 `docs/screenshots/r19-*.png`（390×844），每張都要有**改前／改後**：首頁、遊玩 HUD（連擊）、過關結算、商店、工坊佈置、分享圖卡。另附矮螢幕首頁的改前／改後。
- [ ] `public/fonts/OFL.txt` 存在。設定的「關於」加入一行字型授權說明，例如「字型：源泉圓體（SIL OFL 1.1）」，以圖示為主、文字精簡。
- [ ] 不影響亂數與計分，`RULES_VERSION` 維持 3。不能改壞 R02–R18，`qa:navigation` 必須通過。
- [ ] 遵守 AGENTS.md：Chrome 一律用固定持久 profile `.chrome-profiles/worker-1`／`worker-2`，以 `context.close()` 正常關閉；**不 commit／push／部署**；不提交 `fonts-src/*.otf`。

## 完成回報（由 Codex 填寫）
