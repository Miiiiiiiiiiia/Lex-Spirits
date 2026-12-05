import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const [id, input] = process.argv.slice(2);
if (!id || !input)
  throw Error("Usage: npm run assets:import -- <manifest-id> <image-file>");
const manifest = JSON.parse(await readFile("ASSET_MANIFEST.json", "utf8"));
const asset = manifest.assets.find((a) => a.id === id);
if (!asset) throw Error("Unknown asset ID; add a manifest entry first");
const meta = await sharp(input).metadata();
if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < 512)
  throw Error("Source resolution must be at least 512px per side");
if (asset.transparentBackgroundRequired) {
  if (!meta.hasAlpha)
    throw Error("This asset requires a genuine alpha channel");
  const stats = await sharp(input).stats();
  if (stats.channels[3]?.min === 255)
    throw Error(
      "Alpha channel is entirely opaque; provide a true transparent cutout",
    );
}
const safe = id.replace(/[^a-zA-Z0-9.-]/g, "-");
const version = asset.version + 1;
const original = `art/originals/${safe}.v${version}.png`;
await mkdir("art/originals", { recursive: true });
await sharp(input).png().toFile(original);
const out = asset.file?.startsWith("public/assets/")
  ? asset.file
  : `public/assets/${safe}.webp`;
await sharp(input)
  .resize({
    width: asset.transparentBackgroundRequired ? 600 : 1400,
    withoutEnlargement: true,
  })
  .webp({ quality: 88 })
  .toFile(out);
if (asset.transparentBackgroundRequired)
  await sharp(input)
    .resize({ width: 180, height: 180, fit: "inside" })
    .webp({ quality: 80 })
    .toFile(out.replace(/\.webp$/, "-thumb.webp"));
const bytes = await readFile(out);
Object.assign(asset, {
  file: out,
  original,
  version,
  reviewStatus: "needs-review",
  actualSize: [meta.width, meta.height],
  sha256: createHash("sha256").update(bytes).digest("hex"),
  bytes: bytes.length,
});
await writeFile(
  "ASSET_MANIFEST.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  `${id} v${version} imported; user review required. Source retained.`,
);
