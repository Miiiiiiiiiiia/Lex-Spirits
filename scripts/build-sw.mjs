import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
async function files(dir) {
  const out = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${item.name}`;
    out.push(...(item.isDirectory() ? await files(path) : [path]));
  }
  return out;
}
const output = (process.argv[2] || "dist").replace(/[\\/]+$/, "");
const coreArt = new Set([
  "home.webp",
  "egg.webp",
  "shuro-born.webp",
  "shuro-growth.webp",
  "crystal.webp",
  "shuro-awakened.webp",
  "shuro-complete.webp",
  "shuro-awakened-thumb.webp",
  "shuro-complete-thumb.webp",
  "decor-moon-lantern.webp",
  "decor-fern-planter.webp",
  "decor-star-globe.webp",
  "egg-thumb.webp",
  "shuro-born-thumb.webp",
  "shuro-growth-thumb.webp",
  "crystal-thumb.webp",
  "icon-192.png",
  "icon-512.png",
]);
const list = (await files(output))
  .filter((file) => {
    const name = file.split("/").at(-1);
    if (file.endsWith("/sw.js") || file.includes("/packs/")) return false;
    if (/\.(webp|png|jpg)$/.test(file)) return coreArt.has(name);
    return true;
  })
  .sort();
const hash = createHash("sha256");
for (const file of list) hash.update(await readFile(file));
const version = hash.digest("hex").slice(0, 12);
const template = await readFile("public/sw.js", "utf8");
await writeFile(
  `${output}/sw.js`,
  template
    .replace("__VERSION__", version)
    .replace(
      "__PRECACHE__",
      JSON.stringify(list.map((file) => file.slice(output.length + 1))),
    ),
);
console.log(
  `Service worker ${version}: ${list.length} scoped core files. World map remains lazy.`,
);
