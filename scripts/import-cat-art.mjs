import sharp from "sharp";
import { copyFile, mkdir, readFile, writeFile, access } from "node:fs/promises";
const [reference, atlas, cutoutAtlas] = process.argv.slice(2);
if (!reference || !atlas || !cutoutAtlas)
  throw Error(
    "Usage: node scripts/import-cat-art.mjs <reference PNG> <original atlas PNG> <clean transparent atlas PNG>",
  );
await mkdir("art/previous-shuro-v1", { recursive: true });
for (const id of [
  "egg",
  "shuro-born",
  "shuro-growth",
  "shuro-awakened",
  "shuro-complete",
])
  for (const ending of [".webp", "-thumb.webp"]) {
    const path = `art/previous-shuro-v1/${id}${ending}`;
    try {
      await access(path);
    } catch {
      await copyFile(`public/assets/${id}${ending}`, path);
    }
  }
await copyFile(reference, "art/originals/shuro-cat-reference-v2.png");
await copyFile(atlas, "art/originals/shuro-cat-atlas-v2.png");
await copyFile(cutoutAtlas, "art/originals/shuro-cat-cutout-atlas-v2.png");
const generation = JSON.parse(
  await readFile("art/cat-generation-v2.json", "utf8"),
);
const m = await sharp("art/originals/shuro-cat-cutout-atlas-v2.png").metadata();
if (!m.hasAlpha) throw Error("Cat sprite atlas must include transparency");
const specs = [
  {
    id: "ref.shuro",
    file: "art/originals/shuro-cat-reference-v2.png",
    original: "art/originals/shuro-cat-reference-v2.png",
    usage: "短腿圓臉小貓拾珞v2角色一致性設定",
    targetSize: "1536×1024",
    transparentBackgroundRequired: false,
    version: 2,
    reviewStatus: "ai-initial-review-pending-user",
    generator: "OpenAI ImageGen",
    prompt: generation.entries[0].prompt,
    references: [],
    gameLocation: "角色一致性設定圖",
    rights: "本專案原創AI生成；使用仍依生成工具條款。",
  },
];
const cells = [
  ["egg", 0, 0],
  ["born", 1, 0],
  ["growth", 2, 0],
  ["awakened", 0, 1],
  ["complete", 1, 1],
];
for (const [stage, column, row] of cells) {
  const left = Math.floor((column * m.width) / 3),
    top = Math.floor((row * m.height) / 2);
  const width = Math.floor(((column + 1) * m.width) / 3) - left,
    height = Math.floor(((row + 1) * m.height) / 2) - top;
  const cell = await sharp("art/originals/shuro-cat-cutout-atlas-v2.png")
    .extract({ left, top, width, height })
    .png()
    .toBuffer();
  const sprite = await sharp(cell).trim({ threshold: 15 }).png().toBuffer();
  const asset = `shuro-cat-${stage}-v2`;
  await sharp(sprite)
    .resize({ width: 600, height: 600, fit: "inside" })
    .webp({ quality: 88 })
    .toFile(`public/assets/${asset}.webp`);
  await sharp(sprite)
    .resize({ width: 180, height: 180, fit: "inside" })
    .webp({ quality: 82 })
    .toFile(`public/assets/${asset}-thumb.webp`);
  specs.push({
    id: `spirit.shuro.${stage}`,
    file: `public/assets/${asset}.webp`,
    original: "art/originals/shuro-cat-cutout-atlas-v2.png",
    usage: `短腿圓臉小貓拾珞 ${stage} 形態`,
    targetSize: "600×600內等比",
    transparentBackgroundRequired: true,
    version: 2,
    reviewStatus: "ai-initial-review-pending-user",
    generator: "OpenAI ImageGen",
    prompt: generation.entries[2].prompt,
    references: ["art/originals/shuro-cat-atlas-v2.png"],
    designReference: "art/originals/shuro-cat-reference-v2.png",
    gameLocation: "家園／結果／形態預覽",
    rights: "本專案原創AI生成；使用仍依生成工具條款。",
    sourceCrop: { left, top, width, height },
  });
}
for (const size of [192, 512])
  await sharp("public/assets/shuro-cat-egg-v2.webp")
    .resize(size - 32, size - 32, { fit: "contain", background: "#101b2d" })
    .extend({ top: 16, bottom: 16, left: 16, right: 16, background: "#101b2d" })
    .png()
    .toFile(`public/assets/icon-cat-v2-${size}.png`);
await writeFile(
  "art/cat-asset-specs-v2.json",
  JSON.stringify(specs, null, 2) + "\n",
);
console.log(
  "Imported five cat forms with immutable v2 URLs; old sprites retained; gameplay data untouched.",
);
