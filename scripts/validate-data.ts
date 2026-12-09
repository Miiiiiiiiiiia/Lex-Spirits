import companionRules from "../src/data/companion-rewards.json";
import rangeCoverage from "../src/data/through-345-coverage.json";
import { contentScope, getScopeCoverage } from "../src/engine/scope";
import { readFileSync, existsSync } from "node:fs";
import { bundledPack } from "../src/data/content";
import { validatePack } from "../src/engine/schema";
const p = validatePack(bundledPack);
const read = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"),
  );
const islandRows = read("islands"),
  spiritRows = read("spirits"),
  buildingRows = read("buildings"),
  evolutions = read("evolutions"),
  rewards = read("rewards"),
  balance = read("game-balance");
for (const rows of [islandRows, spiritRows, buildingRows, evolutions, rewards])
  if (new Set(rows.map((r: { id: string }) => r.id)).size !== rows.length)
    throw Error("遊戲設定ID重複");
for (const s of spiritRows) {
  if (!islandRows.some((i: { id: string }) => i.id === s.islandId))
    throw Error("精靈島嶼失聯");
  if (s.available && !p.statutes.some((l) => l.id === s.statuteId))
    throw Error("可玩精靈法條失聯");
  for (const k of s.knowledgePointIds)
    if (!p.knowledgePoints.some((point) => point.id === k))
      throw Error("精靈知識點失聯");
}
for (const b of buildingRows)
  if (!islandRows.some((i: { id: string }) => i.id === b.islandId))
    throw Error("建築島嶼失聯");
if (evolutions.some((e: { stages: unknown[] }) => e.stages.length !== 5))
  throw Error("進化階段不完整");
if (
  Math.abs(
    Object.values(balance.gacha.plannedRates).reduce(
      (n: number, v) => n + Number(v),
      0,
    ) - 1,
  ) > 1e-9
)
  throw Error("未啟用召喚候選機率總和錯誤");
const manifest = JSON.parse(
  readFileSync(new URL("../ASSET_MANIFEST.json", import.meta.url), "utf8"),
);
for (const asset of manifest.assets)
  if (asset.file && !existsSync(new URL("../" + asset.file, import.meta.url)))
    throw Error("素材清單指向不存在的圖片");
console.log(
  `PASS ${p.statutes.length} statutes, ${p.knowledgePoints.length} points, ${p.questions.length} questions. User-authorized release; formal bank: ${p.questions.filter((q) => q.mode === "formal").length}.`,
);
console.log(
  `PASS spirit/island/building/evolution/reward relations; ${manifest.assets.length} asset manifest entries, only actual files treated as generated.`,
);

const coverage = getScopeCoverage(p);
console.log(
  `PASS ${contentScope.articles.length} approved expansion targets; ${coverage.filter((a) => a.demoQuestionCount + a.formalQuestionCount > 0).length} currently playable articles; scope does not grant mastery.`,
);

const actualKeys = new Set(
  p.statutes
    .filter((s) => s.lawId === "tw.civil.code" && s.number <= 345)
    .map((s) => String(s.number) + (s.suffix ? "-" + s.suffix : "")),
);
const excludedKeys = new Set(rangeCoverage.excluded.map((e) => e.articleKey));
for (const key of rangeCoverage.expectedKeys)
  if (actualKeys.has(key) === excludedKeys.has(key))
    throw Error(`到345條覆蓋清單不一致：${key}`);
console.log(
  `PASS through-345: ${actualKeys.size} playable articles; ${excludedKeys.size} separately reported exclusions; selected excerpts, not exhaustive paragraph coverage.`,
);

if (
  new Set(companionRules.decorations.map((d) => d.id)).size !==
    companionRules.decorations.length ||
  companionRules.decorations.some((d) => d.price <= 0)
)
  throw Error("裝飾兌換資料不完整");
for (const d of companionRules.decorations)
  if (!existsSync(new URL(`../public/assets/${d.asset}.webp`, import.meta.url)))
    throw Error("裝飾原圖尚未匯入");
for (const spirit of spiritRows.filter(
  (s: { available: boolean }) => s.available,
)) {
  if (!evolutions.some((e: { id: string }) => e.id === spirit.evolutionId))
    throw Error("精靈成長規則失聯");
  for (const stage of ["egg", "born", "growth", "awakened", "complete"])
    if (
      !spirit.assets[stage] ||
      !existsSync(
        new URL(
          `../public/assets/${spirit.assets[stage]}.webp`,
          import.meta.url,
        ),
      )
    )
      throw Error("五階形態素材不完整");
}
console.log(
  "PASS five real companion forms and fixed-price decoration exchanges; legal evidence remains separate.",
);
