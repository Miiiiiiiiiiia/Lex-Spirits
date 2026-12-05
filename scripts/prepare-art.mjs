import sharp from "sharp";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
const sources = {
  reference: "exec-654b36ce-5653-484e-a963-c02fe8bcee4e.png",
  atlas: "exec-e8405749-a274-4c1a-b5a8-6719ee0263c9.png",
  home: "exec-c23d855e-6ddd-4f5f-a769-846038ca0bc5.png",
  world: "exec-05f6e7bc-8eee-496d-a8d8-24a94c066706.png",
};
// One-time import from the generation workspace. Runtime/build never depends on it.
const input = process.argv[2];
if (!input)
  throw Error(
    "Usage: node scripts/prepare-art.mjs <generated image directory>",
  );
await mkdir("art/originals", { recursive: true });
await mkdir("public/assets", { recursive: true });
for (const [id, file] of Object.entries(sources))
  await copyFile(`${input}/${file}`, `art/originals/${id}.png`);
for (const id of ["home", "world"])
  await sharp(`art/originals/${id}.png`)
    .resize({ width: id === "home" ? 900 : 1400 })
    .webp({ quality: 83 })
    .toFile(`public/assets/${id}.webp`);
const { width, height } = await sharp("art/originals/atlas.png").metadata();
const w = Math.floor(width / 2),
  h = Math.floor(height / 2);
const bounds = [
  ["egg", 0, 0, 0.49, 0.475],
  ["shuro-born", 0.5, 0, 0.5, 0.49],
  ["shuro-growth", 0, 0.475, 0.53, 0.525],
  ["crystal", 0.56, 0.505, 0.44, 0.495],
];
for (const [id, rx, ry, rw, rh] of bounds) {
  const left = Math.floor(rx * width),
    top = Math.floor(ry * height);
  const cropWidth = Math.min(width - left, Math.floor(rw * width)),
    cropHeight = Math.min(height - top, Math.floor(rh * height));
  const cell = await sharp("art/originals/atlas.png")
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .png()
    .toBuffer();
  const png = await sharp(cell).trim({ threshold: 15 }).png().toBuffer();
  await sharp(png)
    .resize({ width: 600, height: 600, fit: "inside" })
    .webp({ quality: 88 })
    .toFile(`public/assets/${id}.webp`);
  await sharp(png)
    .resize({ width: 180, height: 180, fit: "inside" })
    .webp({ quality: 80 })
    .toFile(`public/assets/${id}-thumb.webp`);
}
for (const size of [192, 512])
  await sharp("public/assets/egg.webp")
    .resize(size - 32, size - 32, { fit: "contain", background: "#101b2d" })
    .extend({ top: 16, bottom: 16, left: 16, right: 16, background: "#101b2d" })
    .png()
    .toFile(`public/assets/icon-${size}.png`);
console.log(
  "Originals retained; 2 scenes, 4 transparent cutouts, 4 thumbnails, 2 icons prepared.",
);
