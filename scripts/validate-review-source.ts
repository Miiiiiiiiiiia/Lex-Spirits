import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { contentScope } from "../src/engine/scope";
const path = "content/review/civil-phase2-user-excerpts.v1.json";
const bytes = readFileSync(path);
const source = JSON.parse(bytes.toString());
function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
check(
  readFileSync(path.replace(".json", ".sha256"), "utf8").split(" ")[0] ===
    createHash("sha256").update(bytes).digest("hex"),
  "Source hash mismatch",
);
check(
  source.provenance === "user-provided" &&
    source.officialVerified === false &&
    source.legalReviewed === false,
  "Unverified source must retain provenance",
);
check(
  JSON.stringify(source.articles.map((a: any) => a.statuteId)) ===
    JSON.stringify(contentScope.articles.map((a) => a.statuteId)),
  "Excerpt scope mismatch",
);
const ids = new Set<string>();
for (const a of source.articles) {
  check(
    a.reviewStatus === "pending" &&
      a.officialVerified === false &&
      a.amendedAt === null &&
      a.effectiveStatus === "not-independently-verified",
    "Article trust or dates incorrectly promoted",
  );
  check(a.paragraphs.length > 0, "Missing text");
  a.paragraphs.forEach((p: any, index: number) => {
    check(
      p.paragraph === index + 1 &&
        p.id === `${a.statuteId}.p${index + 1}` &&
        !ids.has(p.id),
      "Invalid paragraph identity",
    );
    check(
      p.kind === "statute-transcription" &&
        typeof p.text === "string" &&
        p.text.length > 0 &&
        !p.text.includes("\n"),
      "Invalid transcription",
    );
    ids.add(p.id);
  });
}
console.log(
  `Review source: ${source.articles.length} articles / ${ids.size} paragraphs; user-provided, pending, excluded from bundled bank.`,
);
