# AGENTS.md — 方塊煉金術 Blockalchemy

你是這個專案的實作工程師。監督者（Claude）負責企劃、驗收、git 提交、推送與部署。

## 必讀
- `docs/GDD.md`：完整企劃書，是需求來源。
- `docs/TASKS/` 裡最新的任務單：本輪要做的事與驗收標準。

## 指令
- `npm.cmd install`（Windows 上用 `npm.cmd`，不要用 PowerShell 的 `npm` alias）
- `npm.cmd run dev` / `npm.cmd run build` / `npm.cmd run typecheck` / `npm.cmd test` / `npm.cmd run sim`
- 每輪結束前，`typecheck`、`test`、`build` 都必須通過。

## 規則
1. **只在這個資料夾內寫檔**。不要全域安裝套件，不要改系統設定。
2. **不要執行 `git commit`、`git push`、`vercel`、任何部署指令**。監督者會驗收後自己提交。你可以用 `git status`／`git diff` 檢查自己的改動。
3. **Chrome 規則（非常重要）**：這台電腦上，每次用「新的 user-data-dir」啟動 Chrome／Chromium 都會造成一次 Windows 登入失敗，累積 10 次會鎖住電腦帳號。
   - 不要用 Puppeteer/Playwright 的預設暫存 profile，也不要用 `chromium.launch()` 搭配 incognito 預設行為。
   - 一定要用固定的持久 profile：Playwright 用 `chromium.launchPersistentContext('E:/claude_1000/遊戲/blockalchemy/.chrome-profiles/worker-1', …)`；Puppeteer 傳固定 `userDataDir`。每個平行 worker 用自己固定的資料夾（worker-1、worker-2…），最多同時 2 個。
   - 一律用 `context.close()`／`browser.close()` 正常關閉，**不要 kill Chrome 行程**。
   - `.chrome-profiles/` 已在 `.gitignore`。
4. 不使用任何外部圖片、音檔或有版權的素材；美術與聲音全部程式產生。**唯一例外是字型**：只能用監督者放在 `fonts-src/` 的 SIL OFL 1.1 開源字型（目前為源泉圓體 2 台灣字形版 GenSenRounded2 TW），子集化後自行託管在 `public/fonts/`，並附上授權檔；不得從網路或 CDN 載入字型，不得以「Source」為字型命名（OFL 保留名稱）。
5. 介面文字用繁體中文（台灣用語），字串集中放在 i18n 檔。
6. 遊戲邏輯放 `src/core/`（純 TypeScript，無 DOM），要有單元測試。
7. 每輪結束時更新：
   - `README.md`（繁體中文：遊戲介紹、玩法、操作、開發指令）
   - `CHANGELOG.md`（本輪新增／修改）
   - `docs/TASKS/` 對應任務單底部的「完成回報」：做了什麼、沒做什麼、已知問題、建議下一步。
8. 遇到不確定的設計細節，自己做出合理決定並在完成回報中寫明，不要停下來等待。
9. 修改會影響亂數或計分的規則（含抽牌、商店、鍋主、試煉配方、角色及觸媒）時，必須遞增 `src/core/model.ts` 的 `RULES_VERSION`，並驗證舊版好友挑戰可遊玩且標為不計勝負。判斷標準是「**已存在的種子／操作重播後，結果會不會改變**」：只附加新內容（例如在陣列尾端新增角色、新題號），且舊種子重播結果完全不變時，**不要**遞增版本，以免既有好友挑戰全部變成不計勝負；改用新的連結格式區隔新內容，並用固定樣本測試證明舊結果不變。
