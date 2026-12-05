import sharp from "sharp";
import { readFile, writeFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
const style =
  "原創成人向日系幻想RPG，柔和水彩與細膩筆觸；午夜藍、森林墨綠、青瓷綠、柔紫、月白、黃銅金，低至中飽和度；精緻浪漫、具微縮立體感；禁止商業IP、文字、條號、數字與UI。";
const character =
  "拾珞v2：奶油色毛、短腿圓臉、三角小貓耳、青瓷綠大眼睛、蓬鬆尾巴，四足小貓比例；短綠披風與葉形別針、小金繼圓盾與無字法典放在前掌旁。成長後仍是可愛圓滾滾的動物，不變成人形、不長兔耳。";
const specs = [
  [
    "ref.shuro",
    "art/originals/reference.png",
    "角色一致性設定圖",
    "1536×1024",
    false,
    "正面、側面、背面、表情與盾牌、精靈蛋道具設定圖，暖羊皮紙底，無標籤。",
    "art/originals/reference.png",
    [],
  ],
  [
    "scene.home",
    "public/assets/home.webp",
    "家園／載入／主視覺共用",
    "1024×1536",
    false,
    "金繼之庭浮空島，月夜森林、左側發光法典圖書館、右側修復拱門與晶湖，紫藤、石台；下三分之一留空給角色，頂部暗星空供程式疊字。",
    "art/originals/home.png",
    [],
  ],
  [
    "scene.world",
    "public/assets/world.webp",
    "法律群島地圖",
    "1536×1024",
    false,
    "星海中中央細緻森林金繼島、圖書館與池塘；周邊七座霧中島有時光遺跡、晶湖、黃銅天秤、契約商城、岩堡、親屬村落、月樹神殿；不放文字圖示。",
    "art/originals/world.png",
    [],
  ],
  [
    "spirit.shuro.egg",
    "public/assets/egg.webp",
    "家園與進化圖鑑",
    "627×627 cell",
    true,
    "單顆月白陶瓷精靈蛋，青瓷葉紋、黃銅菱形和細金繼紋，透明背景、全物件留白。",
    "art/originals/atlas.png",
    ["art/originals/reference.png"],
  ],
  [
    "spirit.shuro.born",
    "public/assets/shuro-born.webp",
    "初生精靈立繪",
    "627×627 cell",
    true,
    character + "初生全身立繪，抱破盾，透明背景，全身留白。",
    "art/originals/atlas.png",
    ["art/originals/reference.png"],
  ],
  [
    "spirit.shuro.growth",
    "public/assets/shuro-growth.webp",
    "成長精靈立繪",
    "627×627 cell",
    true,
    character +
      "成長階段，小型金葉冠、修復更完整的盾與精緻花紋披肩，不能只換色，透明背景。",
    "art/originals/atlas.png",
    ["art/originals/reference.png"],
  ],
  [
    "item.memory-crystal",
    "public/assets/crystal.webp",
    "學習資源與獎勵小舖",
    "627×627 cell",
    true,
    "單顆細膩青瓷魔法結晶，黃銅葉片鑲座，晶面內柔和星光，收藏級道具，透明背景。",
    "art/originals/atlas.png",
    [],
  ],
];
const assets = [];
for (const [
  id,
  file,
  usage,
  targetSize,
  transparent,
  prompt,
  original,
  references,
] of specs) {
  const meta = await sharp(file).metadata();
  const buffer = await readFile(file);
  const stats = await sharp(file).stats();
  assets.push({
    id,
    file,
    original,
    usage,
    targetSize,
    actualSize: [meta.width, meta.height],
    transparentBackgroundRequired: transparent,
    hasAlpha: meta.hasAlpha,
    alphaRange: transparent
      ? [stats.channels[3]?.min, stats.channels[3]?.max]
      : null,
    version: 1,
    reviewStatus: "ai-initial-review-pending-user",
    generator: "OpenAI ImageGen",
    prompt: style + prompt,
    references,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    bytes: buffer.length,
    gameLocation: usage,
    rights: "本專案原創AI生成；未引用第三方角色或素材；使用仍依生成工具條款。",
  });
}
const queue = [
  [
    "spirit.shuro.awakened",
    "拾珞覺醒：金繼盾完全修復，背後細緻葉環，保持原角色辨識度。",
    true,
    "1536×1536",
  ],
  [
    "spirit.shuro.complete",
    "拾珞完全體：優雅成熟森林守護者，金葉光環與精緻長披肩，保留同一臉型耳型與配件。",
    true,
    "1536×1536",
  ],
  [
    "spirit.shuro.happy",
    "拾珞小貓開心動作：前掌搭著小盾牌、閉眼微笑，全身。",
    true,
    "1024×1024",
  ],
  [
    "spirit.shuro.think",
    "拾珞小貓思考動作：歪頭、前掌搭著小法典，仍保持短腿四足小貓比例。",
    true,
    "1024×1024",
  ],
  [
    "spirit.shuro.rest",
    "拾珞安睡動作：窩在披肩裡，耳朵自然垂落。",
    true,
    "1024×1024",
  ],
  [
    "spirit.linkstar.reference",
    "§185繫星設定圖：三個由細光線連結、彼此具有不同葉形冠的溫柔森林精靈，記憶意象不是法律要件。",
    false,
    "1536×1024",
  ],
  [
    "spirit.shelter.reference",
    "§188庇羽設定圖：一位羽披肩守護者與小助手，彼此獨立但相互照顧，無條號。",
    false,
    "1536×1024",
  ],
  [
    "boss.forgetting",
    "遺忘之霧守護獸：月白裂紋與紫灰迷霧構成的原創優雅巨獸，不恐怖、不含字母，Phase2。",
    true,
    "1536×1536",
  ],
  [
    "building.library",
    "獨立法典圖書館：黃銅圓頂森林書庫，柔和窗光，完整建築與少量草地底座，Phase4。",
    true,
    "1024×1024",
  ],
  [
    "building.workshop",
    "金繼修復工坊：白石、金繼、精緻工具與青瓷窗，Phase4。",
    true,
    "1024×1024",
  ],
  [
    "building.altar",
    "水晶召喚祭壇：黃銅葉片環繞月白圓台，星海與青瓷晶體，Phase3。",
    true,
    "1024×1024",
  ],
  [
    "item.rare-cloak",
    "拾珞稀有月藤披肩造型設計，獨特刺繡與剪裁，不能只換色，Phase3。",
    true,
    "1536×1536",
  ],
  [
    "item.achievement",
    "首次無提示回憶徽章：黃銅葉形與精緻小記憶結晶，無文字，Phase3。",
    true,
    "1024×1024",
  ],
  [
    "ui.frame",
    "細緻黃銅葉紋UI框，九宮格可切片透明中空，低對比、不含文字，後續美術擴充。",
    true,
    "1536×1024",
  ],
];
for (const [id, description, transparent, targetSize] of queue)
  assets.push({
    id,
    file: null,
    original: null,
    usage: description,
    targetSize,
    transparentBackgroundRequired: transparent,
    version: 0,
    reviewStatus: "queued-not-generated",
    generator: null,
    prompt:
      style +
      (id.startsWith("spirit.shuro") ? character : "") +
      description +
      " 構圖置中、四周保留至少8%留白，禁止裁切主體、無字無數字無UI。",
    references: id.startsWith("spirit.shuro")
      ? ["art/originals/shuro-cat-reference-v2.png"]
      : [],
    gameLocation: "future-phase",
    rights: "尚未生成",
  });
const companionSpecs = JSON.parse(
  await readFile("art/companion-reward-asset-specs.json", "utf8"),
);
const catSpecs = JSON.parse(
  await readFile("art/cat-asset-specs-v2.json", "utf8"),
);
for (const spec of [...companionSpecs, ...catSpecs]) {
  const meta = await sharp(spec.file).metadata();
  const data = await readFile(spec.file);
  const stats = await sharp(spec.file).stats();
  const record = {
    ...spec,
    actualSize: [meta.width, meta.height],
    hasAlpha: meta.hasAlpha,
    alphaRange: meta.hasAlpha ? [stats.channels[3]?.min, stats.channels[3]?.max] : null,
    sha256: createHash("sha256").update(data).digest("hex"),
    bytes: data.length,
  };
  const index = assets.findIndex((a) => a.id === spec.id);
  if (index >= 0) assets[index] = record;
  else assets.push(record);
}
await writeFile(
  "ASSET_MANIFEST.json",
  JSON.stringify({ schemaVersion: 1, styleVersion: "2.0", assets }, null, 2) +
    "\n",
);
console.log(
  "Asset manifest written:",
  assets.length,
  "entries;",
  assets.filter((a) => a.file).length,
  "actual asset records.",
);
