# Google Play 上架清單

> **使用者必須在首次上架前確認 packageId。** 預設為 `io.github.iiideveloper00.blockalchemy`。上架後同一個 Play 應用程式永久沿用此識別碼。若要更換，在打包前改 `android/twa-manifest.json`，建置會從該檔讀取識別碼產生網站綁定檔。

| 順序 | 負責 | 待辦 |
| --- | --- | --- |
| 1 | 使用者做 | 確認 packageId 與 Play 上的開發者顯示名稱。 |
| 2 | 使用者做 | 建立並完成 Google Play 開發者帳號驗證。依 Play Console 的帳號類型與畫面確認測試及正式發布資格。 |
| 3 | 使用者做 | 決定是否使用自訂網域。若沿用 `blockalchemy-six.vercel.app`，先確認對該專案和別名的長期管理權。網域移轉或別名變動會讓現有 TWA 失去信任並顯示瀏覽器工具列，既有同源存檔也會留在原網域。 |
| 4 | 使用者做 | 設定 Play App Signing，建立並妥善保管上傳金鑰。取得 Play 安裝包簽署憑證的 SHA-256 指紋及上傳憑證指紋。只分享憑證指紋，將金鑰與密碼保留在安全的位置。若第一個內測包上傳後才取得 Play 指紋，回到下一步更新綁定。 |
| 5 | 監督者做 | 若改網域，同步修改 TWA 主機、網站 scope、圖示與 manifest URL，以及網站分享 URL。設定正式建置環境變數 `ANDROID_CERT_SHA256`，以逗號放入完整的冒號 SHA-256 指紋。重新部署，從實際主機驗證 `/.well-known/assetlinks.json` 直接回 HTTPS 200 與 `application/json`，套件 ID 與簽署憑證吻合。也確認 `/privacy` 為公開 HTTPS 頁面。 |
| 6 | 監督者做 | 依 Bubblewrap 套件文件以 `android/twa-manifest.json` 產生 Android 專案並打包簽署的 `.aab`。在本機或 CI 設定真實簽署路徑與別名，確認符合 Play 當時的目標 SDK。首版 `appVersionCode` 用 1。之後每次上傳新包都比已使用的值大，並更新對應的 `appVersionName`。 |
| 7 | 監督者做 | 將包上傳內部測試軌並邀請使用者。以 Play 安裝的實機包驗證無工具列、直式版面、返回、分享、離線重開、隱私頁及排名刪除。若需要封閉測試，依 Console 的實際流程追加。 |
| 8 | 使用者做 | 檢查實際營運設定後填寫 [資料安全](store/data-safety.md)、[內容分級](store/content-rating.md) 與 [目標年齡](store/target-audience.md)。填入正式隱私網址，套用 [中英文案](store/listing.md) 與 [Play 素材](store/play/)。如果正式營運先關閉排行，調整商店文案及表單。 |
| 9 | 使用者做 | 確認商店預覽、各項聲明與測試資格，提交 Play 審查。 |

排行需另由使用者開啟資料庫，再由監督者按 [排行營運文件](LEADERBOARD.md) 部署。

[Bubblewrap 設定與打包參考](https://github.com/GoogleChromeLabs/bubblewrap/tree/main/packages/cli)
