# 內容包Schema V1

實際可執行的Zod schema位於src/engine/schema.ts；完整可匯入範例可由遊戲設定匯出。頂層：schemaVersion=1、id、version、catalog、statutes、knowledgePoints、questions。

catalog：worldId → subjects[{id,name,multiStatute?}] → laws[{id,subjectId,name,officialCode}] → chapters[{id,lawId,name,enabled}]。行政法同一科目可擁有多法規；法規、章節、條號均不寫入核心演算法。

statutes：id（如tw.civil.code.art184）、lawId、chapterId、articleLabel、number、suffix（條之幾）、version、legalStatus（effective、deleted、not-yet-effective、effective-unverified）、reviewStatus、source、nodes、references。source含url、version、amendedAt、checkedAt、verification與note。nodes各自包含id、paragraph、item、subitem、segment（front/back/main/proviso或後續擴充）、kind與text。references是跨法規條文ID。

knowledgePoints：id、statuteId、nodeId、chapterId、title、kind、summary、reviewStatus、confusableIds。ID不可因文字修正而改變；確實拆分概念時建立新ID並設計遷移，不可默默覆蓋舊證據。

questions共用：id、version、type、knowledgePointIds、chapterId、mode（demo/formal）、reviewStatus、source、prompt、explanation、hint；正式題另需reviewer{name,reviewedAt}。

- single／multi：segments長度=空格數+1；acceptedAnswers是各格可接受字串陣列，choices包含正解。multi支援輸入或使用提示字庫；使用字庫計為hinted。
- error：tokens、errorIndex、choices、acceptedAnswers；需要同時點對位置與修正文字。
- match：pairs[{id,left,right}]至少2組，ID與右側文字不得重複。資料中的ID才是判定依據，不靠畫面排序。

驗證：ID與節點重複、內容重複、來源、答案、挖空數、錯誤位置、配對唯一性、跨表關聯、法規科目章節關聯與正式審查門檻。匯入包須自含引用的資料；採ID合併。新版條文原樣進contentHistory，知識點紀錄保留並標記重新確認。匯入不要求改動核心UI。

目前管理工具處理固定schema JSON，不會自動解析私人PDF、逐字稿或生成法律結論；那些轉換器留待後續獨立審查管線。

## 擴充範圍與題庫分離

content-scope.json是產品內容工作清單，不是statutes.json的替代，也不代表玩家熟練度。來源未取得的條文不以假正文或空nodes塞入可用題庫。來源擷取結果只能是候選證據，不能自動切換reviewed或official-verified。個人學習紀錄不放進公開內容範圍清單。
