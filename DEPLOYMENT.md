# Lex Spirits 部署狀態

正式網站：https://miiiiiiiiiiia.github.io/Lex-Spirits/

獨立儲存庫：https://github.com/Miiiiiiiiiiia/Lex-Spirits

## 已完成

- 使用者授權建立公開遊戲網站；未使用或覆蓋water-solution-islands。
- 使用者建立獨立儲存庫、將它加入Codex Connector，並啟用GitHub Pages。
- 本機提交已推送至main，GitHub Actions的測試、驗證與建置通過，Pages部署成功。
- main推送會自動測試、建置子路徑並部署，亦可手動執行工作流程。
- 部署後工作流程直接檢查自家公開網站的HTML、JS、CSS、manifest、Service Worker與主要WebP圖片。結果可在Actions查看。
- 本機及Pages子路徑的6項瀏覽器流程均通過，含離線、存檔及更新。真實iOS實機尚待使用者驗收。

## 從預覽版轉移

在環境預覽遊戲設定匯出備份，再到正式網站的設定匯入。兩個網址的IndexedDB存檔彼此獨立，不會自動同步。不同裝置亦需備份移轉。

正式網址不依賴Codex環境是否運作。首次連網開啟完成快取後，核心試煉可離線；尚未下載的選用群島地圖需要先連網開啟。

## 維護與限制

不要提交私人講義、憑證或個人學習紀錄。網站部署不代表法律審查完成，現有內容仍是待查核示範題庫。

此Cloud環境的網路政策無法直接存取github.io；因此公開網站資源檢查由正常的GitHub部署工作流程執行，而不是聲稱已在此環境的Safari實機驗證。
