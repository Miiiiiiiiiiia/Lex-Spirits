/** Capture immutable official sources. Does not approve legal content or create questions. */
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  access,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { contentScope, checkOfficialResponse } from "../src/engine/scope";
const args = process.argv.slice(2);
const allowed = new Set(["--fetch", "--dry-run", "--only", "--output"]);
for (let i = 0; i < args.length; i++) {
  if (!allowed.has(args[i])) throw Error(`Unknown argument: ${args[i]}`);
  if (["--only", "--output"].includes(args[i])) {
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      throw Error("Missing argument value");
    i++;
  }
}
const value = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const only = value("--only");
const articles = contentScope.articles.filter(
  (a) => !only || a.officialArticleKey === only,
);
if (!articles.length)
  throw Error("Article is not in this approved expansion scope");
if (!args.includes("--fetch") || args.includes("--dry-run")) {
  console.log(
    JSON.stringify(
      {
        mode: "dry-run",
        networkRequests: 0,
        articles: articles.map((a) => ({ id: a.statuteId, url: a.sourceUrl })),
        note: "Add --fetch only after official-source network access is enabled. Captures still require legal review.",
      },
      null,
      2,
    ),
  );
} else {
  const out = resolve(value("--output") ?? "local-sources/official");
  await mkdir(out, { recursive: true });
  const exec = promisify(execFile);
  const temp = await mkdtemp(join(tmpdir(), "lex-official-"));
  const captures = [];
  try {
    for (const article of articles) {
      const file = join(temp, "page.html");
      let response: { stdout: string };
      try {
        response = await exec(
          "curl",
          [
            "--silent",
            "--show-error",
            "--fail-with-body",
            "--proto",
            "=https",
            "--max-time",
            "20",
            "--max-redirs",
            "0",
            "--output",
            file,
            "--write-out",
            "%{http_code}\n%{content_type}\n%{url_effective}",
            article.sourceUrl,
          ],
          { maxBuffer: 1024 * 1024 },
        );
      } catch (error) {
        const code = (error as { code?: number | string }).code;
        throw Error(
          `來源擷取停止：${article.articleLabel}，curl exit ${code}。尚未完成查核，未修改題庫。`,
        );
      }
      const [status, contentType, url] = response.stdout.trim().split("\n");
      const html = await readFile(file, "utf8");
      const check = checkOfficialResponse(article, {
        status: Number(status),
        contentType,
        url,
        html,
      });
      const hash = createHash("sha256").update(html).digest("hex");
      const filename = `${article.statuteId}-${hash.slice(0, 16)}.html`;
      const path = join(out, filename);
      try {
        await access(path);
        const existing = await readFile(path, "utf8");
        if (existing !== html) throw Error("Existing source hash collision");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT")
          await writeFile(path, html, { flag: "wx" });
        else throw error;
      }
      const capture = {
        id: article.statuteId,
        sourceUrl: article.sourceUrl,
        finalUrl: url,
        fetchedAt: new Date().toISOString(),
        httpStatus: Number(status),
        contentType,
        sha256: hash,
        file: filename,
        bytes: Buffer.byteLength(html),
        ...check,
        amendedAt: null,
        legalReviewedAt: null,
      };
      captures.push(capture);
      await writeFile(
        join(out, `${article.statuteId}-${hash.slice(0, 16)}.json`),
        JSON.stringify(capture, null, 2) + "\n",
      );
      console.log(
        `Captured ${article.articleLabel}; legal review still pending.`,
      );
      await new Promise((r) => setTimeout(r, 500));
    }
    await writeFile(
      join(out, `capture-${Date.now()}.json`),
      JSON.stringify(
        { schemaVersion: 1, scopeId: contentScope.id, captures },
        null,
        2,
      ) + "\n",
    );
    console.log(
      `${captures.length} sources captured; no statutes/questions promoted or overwritten.`,
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
