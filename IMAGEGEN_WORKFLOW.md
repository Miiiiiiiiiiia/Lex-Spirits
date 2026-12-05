# ImageGen美術管線

已確認此執行環境有真正OpenAI ImageGen，已實際生成4張來源圖：拾珞設定圖、四格透明素材圖集、直式金繼家園、橫式群島。沒有假設其他美術或動畫工坊存在，也未安裝第三方MCP或使用付費API。

順序：先ART_DIRECTION與CHARACTER_DESIGN → 設定圖 → 以設定圖為參考的蛋／初生／成長／結晶圖集 → 場景 → 圖片初審 → 保留原圖 → Sharp切分／WebP最佳化 → manifest登錄 → 實際手機畫面檢查。圖集各格的角色不是CSS換色，成長有葉冠及盾牌與披肩變化。

ASSET_MANIFEST.json每張實際素材與後續佇列都有獨立ID、可交給ImageGen的完整Prompt、參考圖、用途、尺寸、透明度、版本、審查與對應位置。圖集保留於art/originals/atlas.png，四個獨立cutout共用此原圖。主視覺／載入／家園共用同一背景，非三張獨立生成作品。

生成後用影像metadata檢查尺寸與alpha、目視檢查辨識度、手機截圖檢查裁切與文字遮罩。現有圖為AI初審、待使用者驗收；不宣稱達到人工美術總監完整商業驗收。

匯入指令：npm run assets:import -- <asset-id> <image-path>。會保存新版原圖、配置對應資源位置、最佳化WebP、更新hash／版本並重設待審查。新角色與不同進化必須引用相應設定圖；不要直接把未生成的Prompt當作素材。

後續工作佇列含動作、其他精靈設定圖、魔王、獨立建築、祭壇、稀有造型、成就與裝飾UI。其狀態明確為queued-not-generated，不屬已完成素材；覺醒與完全體已在下述養成修正批次生成。

## 養成獎勵新增素材

已實際生成shuro-advanced-atlas-v1.png（1774×887）、decorations-original-atlas-v1.png（2172×724），並以ImageGen去除裝飾背景，產出decorations-cutout-atlas-v1.png（2172×724）。透明邊緣與實際UI仍需觀察，列為AI初審、待使用者驗收，不冒充人工美術驗收。

完整Prompt與參考關係保存在art/companion-rewards-generation.json。scripts/prepare-companion-rewards.mjs為本次原始工具輸出的單次匯入紀錄，保留原圖後依格切分及WebP最佳化；執行環境重建後可直接使用已保存原圖，應用建置不依賴generated_images。新素材規格表在art/companion-reward-asset-specs.json，asset-catalog會合併這些已生成項目，不再將覺醒／完全體標成未生成。

## 小貓v2流程

以明確短腿圓臉小貓身份先生成新設定圖，再依該圖生成三欄兩列五階圖集，最後用ImageGen進行透明背景編修。完整Prompt、輸入參考與透明設定見art/cat-generation-v2.json。

使用node scripts/import-cat-art.mjs <設定圖> <原始圖集> <透明編修圖集>匯入：保留原圖、v1歷史切圖、按格切分，產生五階WebP及縮圖、新版圖示與art/cat-asset-specs-v2.json。asset-catalog在既有素材後套用v2資料，不以舊長耳角色覆蓋小貓。建置不依賴generated_images或外部服務。
