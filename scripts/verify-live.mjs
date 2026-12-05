/** Post-deployment verification for our own published game, without credentials. */
const site = new URL(process.env.SITE_URL || "");
if (
  site.protocol !== "https:" &&
  !(
    site.protocol === "http:" &&
    ["127.0.0.1", "localhost"].includes(site.hostname)
  )
)
  throw Error("Use HTTPS, or a local test server");
if (!site.pathname.endsWith("/")) site.pathname += "/";
async function get(path, expectedType) {
  const url = new URL(path, site);
  let error;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!response.ok)
        throw Error(`HTTP ${response.status} for ${url.pathname}`);
      const type = response.headers.get("content-type") || "";
      if (!expectedType.test(type))
        throw Error(`Unexpected Content-Type ${type} for ${url.pathname}`);
      if (/attachment/i.test(response.headers.get("content-disposition") || ""))
        throw Error("Website returned a download attachment");
      const text = await response.text();
      if (!text.length) throw Error(`Empty response: ${url.pathname}`);
      console.log(`PASS ${response.status} ${url.pathname} (${type})`);
      return text;
    } catch (e) {
      error = e;
      if (attempt < 4)
        await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
  throw error;
}
const html = await get("./", /text\/html/);
if (!html.includes("Lex Spirits") || !html.includes('id="root"'))
  throw Error("Not the Lex Spirits game page");
const script = html.match(/<script[^>]*src="([^"]+\.js)"/);
const style = html.match(/<link[^>]*href="([^"]+\.css)"/);
if (!script || !style) throw Error("Built JavaScript or CSS reference missing");
await get(script[1], /javascript/);
await get(style[1], /text\/css/);
const manifest = JSON.parse(await get("manifest.webmanifest", /json|manifest/));
if (
  manifest.short_name !== "法則精靈" ||
  manifest.start_url !== "./" ||
  manifest.scope !== "./" ||
  manifest.display !== "standalone"
)
  throw Error("Incorrect PWA manifest");
for (const size of [192, 512])
  await get(`assets/icon-cat-app-v3-${size}.png`, /image\/png/);
const sw = await get("sw.js", /javascript/);
if (sw.includes("__PRECACHE__") || sw.includes("__VERSION__"))
  throw Error("Unbuilt service worker template");
for (const image of [
  "home",
  "crystal",
  "world",
  "shuro-cat-egg-v2",
  "shuro-cat-born-v2",
  "shuro-cat-growth-v2",
  "shuro-cat-awakened-v2",
  "shuro-cat-complete-v2",
  "decor-moon-lantern",
  "decor-fern-planter",
  "decor-star-globe",
])
  await get(`assets/${image}.webp`, /image\/webp/);
console.log(`Verified published game resources: ${site.href}`);
