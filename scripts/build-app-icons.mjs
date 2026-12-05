// Derivatives of the preserved ImageGen kitten artwork; no new illustration.
import sharp from "sharp";
for (const size of [192, 512]) {
  const sprite = await sharp("public/assets/shuro-cat-born-v2.webp")
    .trim()
    .resize(Math.round(size * 0.78), Math.round(size * 0.78), { fit: "inside" })
    .png()
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: "#101b2d" },
  })
    .composite([{ input: sprite, gravity: "centre" }])
    .png()
    .toFile(`public/assets/icon-cat-app-v3-${size}.png`);
}
