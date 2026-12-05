# 法則精靈：法典群島

民法正式練習已開放26條、56個知識點、63題，涵蓋§184～§198（含191之1至之3）、§213～§218之1（含216之1）。使用者明確指定將提供正文加入正式題庫；來源仍標示使用者提供、尚未獨立官方查核與專業法律審查。

新增51題逐項原文填空，既有184條12題與穩定ID保留。題庫包含單字填空、多字填空、配對與抓錯；新增條文目前使用單字填空。試煉頁或設定可單選侵權行為、損害賠償，或明確選擇兩個範圍都練；切換會保存已作答進度並重新安排題單。正式與示範進度分開保存，舊存檔在沒有進行中試煉時自動更新；既有試煉結束後更新。

發布狀態user-authorized與法律審查reviewed、來源official-verified分開。此次發布不宣稱整個Phase 2完成。


獨立、手機優先、無後端的法律記憶養成遊戲。正式網站已加入本批使用者指定發布的民法練習內容；其餘Phase 2玩法仍依ROADMAP逐步開發。

**目前是示範世界。** 官方全國法規資料庫請求回傳403，民法184條文字為未完成官方核對的示範轉錄；1條法條、5個知識點、12道題均待審查。正式題庫0題，不可將本版視為已審查司法官考試教材。示範與正式進度完全分開。

## 執行

需要 Node.js 26 或24、npm。從本資料夾執行，沒有絕對路徑依賴。

```sh
npm ci
npm run dev
```

Vite預設5173埠。瀏覽器開啟終端顯示的網址；不要直接打開index.html。正式預覽：

```sh
npm run validate:data
npm test
npm run build
npm run preview -- --port 4173
```

開啟預覽後，PWA會快取核心遊戲。首次開啟必須在線；之後可離線答題。iPhone在Safari分享選單選「加入主畫面」。不同裝置的IndexedDB進度**不會自動同步**，需在設定匯出備份並於另一裝置匯入。清除網站資料可能刪除進度。

## 可玩內容

首頁一鍵30秒試煉，另有1分鐘與3分鐘模式，目標分別2／4／最多8題。支援單字挖空、多重挖空、法條配對、錯誤辨識。已完成作答逐題以IndexedDB交易保存，退出、背景切換或重新載入後可繼續。可以提早收尾，不會被計時器強迫完成。

客觀證據支持精靈孵化及初階成長；同日重刷不加速熟練或重複領取同知識點資源。完整覺醒及完全體必須有無提示、延遲回憶，Phase1不可能取得。圖鑑可查看個別知識點、原文轉錄、審查狀態與下一次複習。不是精確度百分比或答題量排行榜。

## 專案結構

- `src/engine/`：題庫schema、客觀判定、間隔重複與證據進化。
- `src/data/*.json`：法律世界、法規、知識點、題目、角色、經濟與島嶼。
- `src/storage/`：IndexedDB、本機遷移、交易保存、備份及資料包更新。
- `src/components/`：手機試煉、圖像分層、對話框及次級管理工具。
- `public/assets/`：最佳化WebP與縮圖；`art/originals/`：實際ImageGen高解析原圖。
- `ASSET_MANIFEST.json`：素材ID、Prompt、參考圖、檔案、尺寸、透明度、版本與審查狀態。
- `tests/`：引擎單元測試與Playwright實際瀏覽器流程。

## 素材匯入

```sh
npm run assets:import -- spirit.shuro.born ./new-illustration.png
```

需符合manifest中的透明度及解析度要求。匯入會保留新版原圖，更新對應WebP與manifest，標為待審查；不要把待製作素材標記完成。`scripts/prepare-art.mjs`是本次素材圖集的一次性切分工具，不是一般建置前提，只有重做原始產圖匯入時才需要它的輸入目錄。

## 題庫管理

設定 → 法典工坊可匯出完整範例、驗證匯入JSON、啟用章節。資料必須自含所引用法規、科目、章節與知識點；可先匯出目前資料包後擴充。新法條／新科目不得重用條號作ID。更新法條保留既有知識點紀錄及舊條文版本，並標記重新確認。私人講義不要提交到GitHub。此工具不會把AI產出自動視為已審查教材。

## 測試與畫面

```sh
npm test
npm run validate:data
npm run build
npx playwright install chromium
npm run test:e2e
```

可用既有Chrome：設定 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 為該裝置實際路徑再跑測試。不要在程式碼寫死電腦路徑。瀏覽器測試以4173埠、`/Lex-Spirits/`子路徑啟動測試預覽伺服器，會產生 `docs/screenshots/` 截圖。這些是Chromium裝置尺寸模擬，不是真實iPhone/iPad Safari驗證。詳細結果見 `TEST_REPORT.md`。

## GitHub Pages準備

本資料夾是獨立專案。正式網站：https://miiiiiiiiiiia.github.io/Lex-Spirits/ 。程式庫：https://github.com/Miiiiiiiiiiia/Lex-Spirits 。建立新的 `Lex-Spirits` 儲存庫後，僅推送本資料夾內容；不要合併回舊法律或水溶液專案。

1. GitHub → 新儲存庫，名稱可用Lex-Spirits；先確認可見性與內容授權。
2. 推送本專案後，在Settings → Pages選GitHub Actions。
3. 第一次推送至main會自動觸發Build and deploy Lex Spirits；也可在Actions手動Run workflow。
4. 工作流程會驗證、測試、以儲存庫名稱設定子路徑、建置並部署。部署後仍需驗證公開網址、安裝與離線。

使用者已完成GitHub儲存庫授權與Pages首次啟用，程式碼已推送，Pages部署已成功。每次部署後由GitHub工作流程檢查正式網站的HTML、JS、CSS、manifest、Service Worker與場景／角色圖片。私人儲存庫Pages可用性與網站公開範圍取決於帳號方案及設定，私人儲存庫不等於私人網站。若部署使用者／組織根站，改將 `LEX_BASE_PATH` 設為 `/`；一般專案站用 `/儲存庫名稱/`。

## 尚未完成

正式法律審查、真實iOS實機驗收、完整角色動畫、獨立建築／召喚祭壇原畫、完整無提示回憶、魔王、免費召喚與建設均不在本次完成範圍。召喚頁明確標示未開放，沒有假抽卡按鈕。使用者應先驗收Phase1再進入Phase2。

## Phase 2內容準備

見PHASE2_CONTENT_PLAN.md。法典圖書館可查看26條產品擴充目標與實際可用題庫。`npm run sources:collect -- --dry-run`只列出來源，不發送網路請求。官網網域開通後才可用`--fetch`擷取候選來源，擷取不等於審查或自動上架。原本學習紀錄與美術不變。

練習範圍可依民法五編逐層展開至章、節／款與單條，支援指定單條，例如第217條。選擇後顯示本次範圍與可練條數，備份會保留選擇。整部民法擴充範圍與尚待補齊項目見[CIVIL_CONTENT_PLAN.md](CIVIL_CONTENT_PLAN.md)；目前正式題庫仍是26條63題。
