import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import batch from "../src/data/general-1-13-content.json";
import { bundledPack } from "../src/data/content";
import { grade } from "../src/engine/memory";
import {
  initialState,
  setPracticeChapters,
  startSession,
} from "../src/storage/game";
import { statutePath } from "../src/engine/hierarchy";
describe("Civil Code sequential batch 1–13", () => {
  it("covers every article and paragraph with traceable, unverified transcription", () => {
    expect(batch.statutes.map((s) => s.number)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1),
    );
    const bytes = readFileSync(
      "content/review/civil-general-1-13-user-excerpts.v1.json",
    );
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      readFileSync(
        "content/review/civil-general-1-13-user-excerpts.v1.sha256",
        "utf8",
      ).split(" ")[0],
    );
    const archive = JSON.parse(bytes.toString());
    for (const law of batch.statutes) {
      expect(law.nodes).toEqual(
        archive.articles.find((a: any) => a.statuteId === law.id).paragraphs,
      );
      expect(law.source.checkedAt).toBeNull();
      expect(law.source.amendedAt).toBeNull();
      for (const n of law.nodes)
        expect(batch.knowledgePoints.some((k) => k.nodeId === n.id)).toBe(true);
    }
  });
  it("reconstructs exact source wording for all blanks and objectively grades the packaged questions", () => {
    for (const raw of batch.questions) {
      const q = bundledPack.questions.find((q) => q.id === raw.id)!;
      const kp = batch.knowledgePoints.find(
        (k) => k.id === q.knowledgePointIds[0],
      )!;
      const law = batch.statutes.find((s) => s.id === kp.statuteId)!;
      const node = law.nodes.find((n) => n.id === kp.nodeId)!;
      const answers = q.acceptedAnswers!.map((a) => a[0]);
      const rebuilt = q
        .segments!.map((s, i) => s + (answers[i] ?? ""))
        .join("");
      expect(rebuilt).toBe(node.text);
      expect(grade(q, { blanks: answers })).toBe(true);
      expect(grade(q, { blanks: answers.map(() => "錯誤") })).toBe(false);
    }
  });
  it("keeps statutory conditions and hierarchy, and selects only the new chapter", () => {
    const text = (n: number) =>
      batch.statutes
        .find((s) => s.number === n)!
        .nodes.map((n) => n.text)
        .join("");
    expect(text(4)).toContain("如法院不能決定何者為當事人之原意");
    expect(text(7)).toContain("胎兒以將來非死產者為限，關於其個人利益之保護");
    expect(text(8)).toContain("特別災難終了滿一年後");
    expect(statutePath(bundledPack, "tw.civil.code.art1")).toContain(
      "第一編 總則 → 第一章 法例 → 第1條",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art13")).toContain(
      "第二章 人 → 第一節 自然人 → 第13條",
    );
    const session = startSession(
      setPracticeChapters(initialState(), ["tw.civil.general"]),
      180,
    );
    expect(
      session.session!.queue.every(
        (id) =>
          bundledPack.questions.find((q) => q.id === id)?.chapterId ===
          "tw.civil.general",
      ),
    ).toBe(true);
  });
});
