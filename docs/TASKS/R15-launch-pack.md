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
- [ ] A 區 meta 驗證腳本通過；`public/og.png` 為 1200×630；截一張 og 圖預覽放 `docs/screenshots/r15-og.png`。
- [ ] `docs/store/` 有 5 張宣傳直圖與 `listing.md`。
- [ ] typecheck／test／build 通過；主控台 0 錯誤；初始 JS gzip ≤ 70 KB。
- [ ] 不改動任何亂數或計分（不需動 `RULES_VERSION`）；不能改壞 R02–R14。
- [ ] 遵守 AGENTS.md（Chrome 持久 profile；不 commit／push／部署）。

## 完成回報（由 Codex 填寫）
<!-- 已完成、未完成、已知問題 -->
