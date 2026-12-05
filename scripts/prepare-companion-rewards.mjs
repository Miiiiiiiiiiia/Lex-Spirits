import sharp from "sharp";
import { copyFile, readFile, writeFile } from "node:fs/promises";
const advanced =
  "/workspace/generated_images/exec-b11b2a26-a424-4687-a281-fe066ce4f25f.png";
const decorations =
  "/workspace/generated_images/exec-a9102d70-7b92-4621-87df-63a7562dbaf9.png";
await copyFile(advanced, "art/originals/shuro-advanced-atlas-v1.png");
await copyFile(
  "/workspace/generated_images/exec-9c6ea79f-5443-4a56-b19d-19505728fd06.png",
  "art/originals/decorations-original-atlas-v1.png",
);
await copyFile(decorations, "art/originals/decorations-cutout-atlas-v1.png");
const advancedPrompt =
  "Create an original game character sprite atlas on a truly transparent background, TWO completely separate full-body characters arranged in two equal columns LEFT and RIGHT, no overlap, generous empty gutter, no text no letters no UI. Use the attached image as strict identity/style reference: Shuro, ivory-furred long drooping eared forest guardian, pale sage green eyes, dark forest green embroidered cape, leaf gold brooch, cream ceramic kintsugi golden cracked round shield and dark old book. Painterly Japanese fantasy watercolor with delicate fine edges, muted celadon forest green cream and antique brass. LEFT character is the next AWAKENED evolution: slightly taller graceful guardian, luminous small crescent and leaf crown, layered sage cape, larger shield with star-shaped golden repair, a few tiny floating book leaves. RIGHT character is final COMPLETE evolution, recognizably same face/ears/personality yet visibly more magnificent: tall elegant two-pronged leaf and crescent crown, flowing layered emerald-and-ivory ceremonial mantle, floating small open codex and large ornate ceramic kintsugi shield, subtle pale gold moon ribbon. Both must be full body including feet with complete silhouettes, front three-quarter view, each centered inside its own half with 10 percent clear margins on ALL edges. Avoid cropped ears or shield, no scene, no rectangle or frame, no existing franchise character resemblance. Maintain same warm refined soft watercolor rendering as reference; distinct evolution costumes and silhouettes, NOT just color shifts. Transparent background.";
const decorPrompt =
  "Original fantasy game decoration sprite atlas, three isolated objects in THREE equal columns LEFT CENTER RIGHT, genuinely transparent background, no text labels symbols letters or UI, no scenery, no overlap and wide clear gutters. Refined miniature Japanese fantasy watercolor, antique brass, cream ceramic, muted celadon, dark forest green, soft pale gold glow, delicate hand-painted textured edges, romantic woodland library mood. LEFT: a small freestanding antique brass moon lantern with green celadon base and a softly glowing faceted moon-white crystal inside an arched lantern frame; a complete ground standing lantern ornament, not a hanging lamp. CENTER: a squat elegant celadon ceramic flower pot with golden repaired cracks, holding a lush small fern and three ivory bell flowers, whole pot and leaves visible. RIGHT: a small antique brass tabletop armillary sphere / star globe containing a luminous pale lavender orb, encircled with delicate moon and leaf rings, standing on a compact dark green tripod base, complete object. Each item centered inside its own third, approximately same visual size, 15 percent clear empty margins, no ground plane or background rectangle, no cropped parts, tiny contact shadow only. These are clearly separate collectible home decorations for an original adult cozy study companion game. PNG-like transparent sprite atlas.";
const cleanPrompt =
  "Background removal / clean sprite cutout edit only. Preserve these exact THREE objects, their designs, colors, and left-center-right arrangement. REMOVE ALL white watercolor paper, white glow, grey hazy wash, ground shadows and all background pixels around and between the objects. Background must be genuinely fully transparent right up to the silhouettes, including spaces inside lantern frame and star globe frame. NO painted white halo, NO translucent white cloud, NO card, NO ground plane. Retain only actual object pixels; softly glowing crystal is allowed only INSIDE the lantern glass, not around the object. Clean anti-aliased watercolor object edges. Three separate complete objects each in its own equal third with clear transparent gutters and margin on all canvas borders. Do not add labels or change the original objects.";
const specs = [
  [
    "spirit.shuro.awakened",
    "shuro-awakened",
    "art/originals/shuro-advanced-atlas-v1.png",
    0,
    0.46,
    "覺醒階段立繪",
    advancedPrompt,
    ["public/assets/shuro-growth.webp"],
  ],
  [
    "spirit.shuro.complete",
    "shuro-complete",
    "art/originals/shuro-advanced-atlas-v1.png",
    0.46,
    0.54,
    "完全體階段立繪",
    advancedPrompt,
    ["public/assets/shuro-growth.webp"],
  ],
  [
    "decor.moon-lantern",
    "decor-moon-lantern",
    "art/originals/decorations-cutout-atlas-v1.png",
    0,
    1 / 3,
    "結晶小舖／月晶燈盞",
    cleanPrompt,
    ["art/originals/decorations-original-atlas-v1.png"],
  ],
  [
    "decor.fern-planter",
    "decor-fern-planter",
    "art/originals/decorations-cutout-atlas-v1.png",
    1 / 3,
    1 / 3,
    "結晶小舖／青瓷蕨盆",
    cleanPrompt,
    ["art/originals/decorations-original-atlas-v1.png"],
  ],
  [
    "decor.star-globe",
    "decor-star-globe",
    "art/originals/decorations-cutout-atlas-v1.png",
    2 / 3,
    1 / 3,
    "結晶小舖／星環儀",
    cleanPrompt,
    ["art/originals/decorations-original-atlas-v1.png"],
  ],
];
const records = [];
for (const [id, asset, original, x, w, usage, prompt, references] of specs) {
  const m = await sharp(original).metadata();
  const left = Math.floor(x * m.width);
  const width = x + w >= 0.999 ? m.width - left : Math.floor(w * m.width);
  const cell = await sharp(original)
    .extract({ left, top: 0, width, height: m.height })
    .png()
    .toBuffer();
  const cutout = await sharp(cell).trim({ threshold: 15 }).png().toBuffer();
  const size = id.startsWith("spirit") ? 600 : 400;
  await sharp(cutout)
    .resize({ width: size, height: size, fit: "inside" })
    .webp({ quality: 88 })
    .toFile(`public/assets/${asset}.webp`);
  if (id.startsWith("spirit"))
    await sharp(cutout)
      .resize({ width: 180, height: 180, fit: "inside" })
      .webp({ quality: 82 })
      .toFile(`public/assets/${asset}-thumb.webp`);
  records.push({
    id,
    file: `public/assets/${asset}.webp`,
    original,
    usage,
    targetSize: `${size}×${size}內等比`,
    transparentBackgroundRequired: true,
    version: 1,
    reviewStatus: "ai-initial-review-pending-user",
    generator: "OpenAI ImageGen",
    prompt,
    references,
    gameLocation: usage,
    rights: "本專案原創AI生成；未引用第三方角色或素材；使用仍依生成工具條款。",
    sourceCrop: { left, top: 0, width, height: m.height },
  });
}
await writeFile(
  "art/companion-reward-asset-specs.json",
  JSON.stringify(records, null, 2) + "\n",
);
await writeFile(
  "art/companion-rewards-generation.json",
  JSON.stringify(
    {
      entries: [
        {
          original: "art/originals/shuro-advanced-atlas-v1.png",
          prompt: advancedPrompt,
          references: ["public/assets/shuro-growth.webp"],
          transparent_background: true,
        },
        {
          original: "art/originals/decorations-original-atlas-v1.png",
          prompt: decorPrompt,
          references: [],
          transparent_background: true,
        },
        {
          original: "art/originals/decorations-cutout-atlas-v1.png",
          prompt: cleanPrompt,
          references: ["art/originals/decorations-original-atlas-v1.png"],
          transparent_background: true,
        },
      ],
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "Imported 2 advanced forms and 3 home decorations, retained actual ImageGen originals and prompts.",
);
