# 任務單 R17 — 修正 R11–R16 審查發現（小範圍）

**派工者**：監督者 Claude　**日期**：2026-12-02　**執行**：Codex（gpt-6.2-astra, xhigh, Fast）

獨立審查（`docs/reviews/R11-R16-review.md`）找到 6 個問題。**本週 Codex 用量只剩約 2%：依嚴重度順序修，每修一個就跑一次相關測試；P1 最優先。**

1. [P1] `src/core/profile.ts:161` 震動設定改存字串卻沒升存檔版本 → 舊版快取客戶端會把新存檔當損毀並寫入全新存檔（玩家進度消失）。升存檔版本，讓既有「較新存檔保護」生效；加測試：模擬舊版讀到新存檔時不得覆寫。
2. [P2] `src/main.ts:973-975` 跨版本回敬在發起人裝置上被錯誤計勝負。友誼賽狀態要獨立編碼；加往返測試。
3. [P2] `src/workshop.ts:67-69` 活動程式分包載入失敗會讓整個遊戲白畫面。工坊先用預設外觀顯示，失敗的分包只在需要時重試。
4. [P2] `src/ui/lazyTrials.ts:8-10` 損壞存檔中的非整數試煉編號會卡住啟動、無法回復備份。延遲載入前先拒絕非整數編號。
5. [P2] `src/ui/challenge.ts:59-62` 好友試煉結束後無法重玩拿更多星。結果頁提供重玩，或從星圖重新進入時開始一般挑戰。
6. [P3] `src/ui/modes.ts:156-157` 活動閉幕後試煉結果仍顯示無效的「重試」。閉幕時刷新按鈕。

## 驗收
- [x] 每項都有先失敗後通過的測試（第 3、5、6 項使用瀏覽器測試）。
- [x] typecheck／test／build 通過。
- [x] 遵守 AGENTS.md，本輪未執行 commit、push 或部署。亂數與計分規則維持原樣，`RULES_VERSION` 沿用 3。

## 完成回報（由 Codex 填寫）

| 項目 | 狀態與修正 | 回歸測試 |
| --- | --- | --- |
| 1 · P1 | 已修。存檔格式升至 v6，讓 v5 客戶端啟動後的自動儲存保留主檔與備份。 | `tests/modes.test.ts` — `protects both upgraded save slots from a version 5 client at startup` |
| 2 · P2 | 已修。回敬獨立標記友誼賽，保留發起時的規則版本。使用 R13 客戶端實測，直接開啟回敬時判定為「不計勝負」。 | `tests/challenge.test.ts` — `keeps a cross-version %s reply friendly on the originating version`（冒險、試煉） |
| 3 · P2 | 已修。工坊先載入，活動分包失敗時仍可使用設定並返回工坊，再點活動入口即可重試。 | `scripts/review-fixes-qa.ts` — `workshop remains usable and retries the festival program` |
| 4 · P2 | 已修。延遲載入前拒絕非整數題號，主檔含字串或小數題號時會回復有效備份。 | `tests/modes.test.ts` — `recovers the backup for malformed trial ID %j without loading its festival` |
| 5 · P2 | 已修。好友試煉結果頁加入「重來」，清空作答步驟並保留同一封邀請，活動閉幕後仍可重玩。 | `scripts/review-fixes-qa.ts` — `completed friend trial starts a fresh attempt after the festival ends` |
| 6 · P3 | 已修。一般活動試煉跨過閉幕時間時，移除「重來」和「下一題」，保留返回活動星圖的入口。 | `scripts/review-fixes-qa.ts` — `open trial result removes retry at festival closing time` |

`npm.cmd run typecheck`、`npm.cmd test`（14 個檔案、479 項）、`npm.cmd run build` 與 `node --import tsx scripts/review-fixes-qa.ts`（3 項）均通過。瀏覽器驗證使用固定的 worker-1 設定檔。

六項修正均已完成。已知相容性限制是未更新的 R13 客戶端會把跨版本回敬放在收件紀錄，原邀請與回敬會在新版客戶端配對。發起人可直接開啟回敬連結查看「不計勝負」。建議監督者驗收時確認新版和快取舊版各自的顯示。
