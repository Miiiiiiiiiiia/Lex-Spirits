import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname } from "node:path";
const prefix = "/Lex-Spirits/";
const root = resolve(process.env.LEX_PREVIEW_ROOT || "dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".png": "image/png",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (!url.pathname.startsWith(prefix)) {
        res.writeHead(302, { Location: prefix });
        res.end();
        return;
      }
      let relative =
        decodeURIComponent(url.pathname.slice(prefix.length)) || "index.html";
      const path = resolve(root, relative);
      if (path !== root && !path.startsWith(root + "/"))
        throw Error("Forbidden");
      const info = await stat(path);
      if (!info.isFile()) throw Error("Not a file");
      res.writeHead(200, {
        "Content-Type": mime[extname(path)] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      res.end(await readFile(path));
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    }
  })
  .listen(4173, "0.0.0.0", () =>
    console.log("Lex Spirits test preview /Lex-Spirits/ on 4173"),
  );
