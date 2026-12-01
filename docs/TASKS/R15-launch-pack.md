# 任務單 R15 — 上架包裝（範圍小，務必完成）

**派工者**：監督者 Claude　**日期**：2026-12-02　**執行**：Codex（gpt-6.2-astra, xhigh, Fast）

## 背景
R01–R14 已上線。監督者發現 `index.html` 只有一行 description，**沒有任何 Open Graph／Twitter 標籤**：把網址貼到 LINE、Facebook、Discord、X 時不會出現預覽圖，分享吸引力大打折扣。本輪做上架前的包裝。**Codex 本週用量只剩約 7%，請控制範圍、優先完成 A 區，不要做額外重構。**

## A. 社群預覽（最優先）
1. `index.html` 加上完整 meta：`og:title`、`og:description`、`og:image`（絕對網址）、`og:image:width/height`、`og:url`、`og:type`、`og:locale`（zh_TW，另附 en_US）、`twitter:card=summary_large_image`、`theme-color`、完整 description（繁中，約 60 字，講清楚玩法與賣點）。
2. 用程式產生 **1200×630 的 og 圖**（`public/og.png`）：主視覺鍋子＋煉金師＋標題＋一句標語，沿用遊戲美術風格，build 時產生（加進現有 icons 腳本即可）。
3. 驗證：用 Node 讀取 build 後的 `dist/index.html` 檢查所有 meta 存在且 og:image 檔案存在、尺寸正確。

## B. 上架素材
4. 產生 5 張**宣傳直圖**（1242×2688 或 1080×1920）到 `docs/store/`：每張是真實遊戲畫面＋上方一句大標語（例如「拖一塊，爆一手」「每局規則都不同」「4 種玩法」「好友挑戰同一局」「限時祭典」），用 Playwright 固定持久 profile 截圖後合成。
5. `docs/store/listing.md`：繁中與英文的商店描述（短描述 80 字內、長描述、關鍵字、分類建議）。

## C. 關於與隱私
6. 設定裡新增「關於」：版本號、製作說明（程式產生美術與音樂）、GitHub 連結、「本遊戲不收集任何個人資料，存檔只存在你的裝置」的隱私說明。以圖示為主，文字精簡。

## 驗收標準
- [x] A 區 meta 驗證腳本通過；`public/og.png` 為 1200×630；截一張 og 圖預覽放 `docs/screenshots/r15-og.png`。
- [x] `docs/store/` 有 5 張宣傳直圖與 `listing.md`。
- [x] typecheck／test／build 通過；主控台 0 錯誤；初始 JS gzip ≤ 70 KB。
- [x] 不改動任何亂數或計分（不需動 `RULES_VERSION`）；不能改壞 R02–R14。
- [x] 遵守 AGENTS.md（Chrome 持久 profile；不 commit／push／部署）。

## 完成回報（由 Codex 填寫）

### 交付與設計決定

- **社群預覽**採用既有正式分享網域。首頁 HTML 直接提供 64 字繁中描述、雙語系標記、完整 Open Graph 與 X 大圖卡資料。建置時重用遊戲的煉金師、鍋子與寶石繪圖，搭配原創向量題字「方塊煉金術」和標語「一手成金」。產圖不依賴主機字型或瀏覽器。分享圖供爬蟲讀取，遊戲的離線預載會略過這張圖。[原圖](../../public/og.png) · [瀏覽器預覽](../screenshots/r15-og.png)
- **上架素材**採用 1080×1920。以 Playwright 在本機正式版擷取完整手機畫面，再於畫面外加標題。種子 86 的火爐匠實際拖出雙線預估、放手取得 756 分，接著拍攝過關後的商店與該局的好友挑戰書。祭典使用 2027 年 2 月 20 日的測試時鐘。[雙線煉成](../store/01-lines.png) · [觸媒商店](../store/02-relics.png) · [四種玩法](../store/03-modes.png) · [好友挑戰](../store/04-friends.png) · [元宵提燈會](../store/05-festival.png)
- **商店文案**提供繁中與英文的短描述、長描述、關鍵字及建議分類。短描述連標點、空格計算分別為 47 與 71 字元。[商店文案](../store/listing.md)
- **關於**設在設定右上角的 ⓘ，沿用遊戲的說明視窗與返回操作。版本直接讀取套件版本，目前為 1.0.0。繁中、英文皆可查看美術與音樂製作方式、裝置存檔隱私說明，並開啟本專案的 GitHub 原始碼。

### 驗收結果

| 項目 | 實測結果 |
| --- | --- |
| 優先順序與最終檢查 | A 區先通過 `npm.cmd run typecheck`、`npm.cmd test`、`npm.cmd run build`。完成 B、C 後再跑三項，13 個測試檔共 469 項全數通過。 |
| 正式版分享資料 | 建置內的 Node 驗證讀取 `dist/index.html`，核對必填標籤、正式網址和 PNG 檔頭。發行圖與來源檔相同，預覽截圖與來源圖的 1200×630 像素逐點相符。可用 `npm.cmd run qa:social` 重測。 |
| 宣傳圖與設定 | `npm.cmd run qa:store` 通過，五張圖逐檔確認為 1080×1920。中英文「關於」皆可開啟及返回，版本、隱私文字與 GitHub 目的網址正確。主控台錯誤與未捕捉例外皆為 0。 |
| 首頁載入 | 計入首頁首次呈現前的 JS 請求與 HTML 的 modulepreload，普通工坊 gzip 合計 **66,622 bytes**，元宵工坊 **67,202 bytes**，均低於 70,000 bytes。 |
| 回歸 | `npm.cmd run qa:navigation` 通過 44 條返回路徑、8 個離線入口，確認 43 個 JS 分包均已快取。主控台錯誤與頁面例外皆為 0。`src/core/` 無變更，好友挑戰沿用規則版本 3。 |
| 瀏覽器 | 拍圖使用固定的 `.chrome-profiles/worker-1`，導覽回歸使用固定的 `worker-2`。所有測試均以 `context.close()` 正常關閉。 |

### 未完成、已知問題與下一步

本輪指定交付與本機驗收均已完成，無已知阻斷問題。變更留在工作目錄，提交、推送與部署交由監督者。正式站更新後，建議在 LINE、Facebook、Discord 與 X 各貼一次遊戲網址，確認各平台實際抓圖與快取更新結果。
