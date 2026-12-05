# Lex Spirits 部署狀態

使用者已授權建立獨立公開儲存庫並部署網站。此工作不使用或覆蓋water-solution-islands。

## 已完成

- 現有完整程式、原創素材與規格已建立本機Git提交。
- 本機資料驗證、19項單元測試與正式建置通過。
- GitHub Pages工作流程支援main推送與手動執行；含資料驗證、測試、子路徑建置、Pages設定及部署。
- 額外Pages建置與測試可使用獨立輸出目錄，避免覆蓋運作中的環境預覽。
- 手機環境預覽可在平台提供HTTP URL後使用。Vite以LEX_PREVIEW_HOST精確允許該hostname，不設為允許所有Host。

## GitHub外部阻擋

現有GitHub整合可讀取登入帳號，但建立儲存庫被GitHub拒絕：
`GraphQL: Resource not accessible by integration (createRepository)`。

因此尚未建立遠端儲存庫、尚未推送、尚未公開部署。不能將本機提交或環境預覽當成GitHub Pages部署成功。

帳號擁有人需在GitHub建立空的公開Lex-Spirits儲存庫，不初始化README、.gitignore或License。之後代理可檢查授權、連接origin、推送與追蹤部署；如果連線的儲存庫選擇沒有涵蓋新專案，須依GitHub實際錯誤處理授權。

## 驗收

真正部署後需從GitHub回傳的Pages網址驗證HTML、JS、圖片、manifest、Service Worker與離線；尚未取得真實公開網址，不產生或宣稱已驗證預測網址。

環境預覽與正式網站的瀏覽器存檔按來源分開。轉移前可在遊戲設定匯出備份，正式網站匯入；不會自動同步。法律內容仍為待審查示範，不因部署變成正式考試教材。
