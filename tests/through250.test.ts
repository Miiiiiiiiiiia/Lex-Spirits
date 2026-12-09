import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import batch from "../src/data/through-250-content.json";
import coverage from "../src/data/through-250-coverage.json";
import { bundledPack } from "../src/data/content";
import { grade } from "../src/engine/memory";
import { hierarchyStatutes, statutePath } from "../src/engine/hierarchy";
import {
  initialState,
  setPracticeChapters,
  startSession,
  submitAnswer,
  finishSession,
} from "../src/storage/game";
describe("article foundation coverage through 250", () => {
  it("accounts for every base and inserted article, with explicit exclusions", () => {
    const actual = new Set(
      bundledPack.statutes
        .filter((s) => s.number <= 250)
        .map((s) => String(s.number) + (s.suffix ? "-" + s.suffix : "")),
    );
    const excluded = new Set(coverage.excluded.map((e) => e.articleKey));
    expect(actual.size).toBe(264);
    expect(coverage.expectedKeys).toHaveLength(267);
    for (const key of coverage.expectedKeys) {
      expect(actual.has(key) !== excluded.has(key)).toBe(true);
      if (!excluded.has(key)) {
        const s = bundledPack.statutes.find(
          (s) => String(s.number) + (s.suffix ? "-" + s.suffix : "") === key,
        )!;
        const points = new Set(
          bundledPack.knowledgePoints
            .filter((k) => k.statuteId === s.id)
            .map((k) => k.id),
        );
        expect(
          bundledPack.questions.filter(
            (q) =>
              q.mode === "formal" &&
              q.knowledgePointIds.some((k) => points.has(k)),
          ).length,
        ).toBeGreaterThan(0);
      }
    }
    expect([...excluded].sort()).toEqual(["166-1", "219", "228"]);
  });
  it("preserves selected source text, paragraph/item identity and unverified provenance", () => {
    const path = "content/review/civil-through250-user-selected-excerpts.v1";
    const bytes = readFileSync(path + ".json");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      readFileSync(path + ".sha256", "utf8").split(" ")[0],
    );
    const source = JSON.parse(bytes.toString());
    expect(source.archiveScope).toBe("selected-paragraph-or-item-excerpts");
    for (const law of batch.statutes) {
      expect(law.nodes).toEqual(
        source.articles.find((a: any) => a.statuteId === law.id).nodes,
      );
      expect(law.source.checkedAt).toBeNull();
      expect(law.source.amendedAt).toBeNull();
      expect(law.nodes[0].segment).toBe("excerpt");
      expect(law.reviewStatus).toBe("user-authorized");
    }
  });
  it("reconstructs all generated blanks and corrections to the provided excerpts", () => {
    expect(batch.questions).toHaveLength(450);
    for (const row of batch.questions) {
      const q = bundledPack.questions.find((q) => q.id === row.id)!;
      const kp = batch.knowledgePoints.find(
        (k) => k.id === q.knowledgePointIds[0],
      )!;
      const source = batch.statutes.find((s) => s.id === kp.statuteId)!.nodes[0]
        .text;
      const answers = q.acceptedAnswers!.map((a) => a[0]);
      const text =
        q.type === "error"
          ? q
              .tokens!.map((t, i) => (i === q.errorIndex ? answers[0] : t))
              .join("")
          : q.segments!.map((s, i) => s + (answers[i] ?? "")).join("");
      expect(text).toBe(source);
      expect(grade(q, { blanks: answers, errorIndex: q.errorIndex })).toBe(
        true,
      );
      expect(
        grade(q, {
          blanks: answers.map(() => "錯誤"),
          errorIndex: q.errorIndex,
        }),
      ).toBe(false);
    }
  });
  it("uses the explicitly marked occurrence, even when the same word occurs earlier", () => {
    for (const line of readFileSync(
      "content/review/civil-14-250-selected-excerpts.txt",
      "utf8",
    )
      .trim()
      .split("\n")) {
      const [key, , ...rest] = line.split("|");
      const marked = line.slice(line.indexOf("|", line.indexOf("|") + 1) + 1);
      expect(
        batch.questions.find((q) => q.id === `q.civil.${key}.excerpt.single`)!
          .segments![0],
      ).toBe(marked.split("[[")[0]);
    }
  });
  it("rotates the available format across single-article sessions", () => {
    let state = startSession(
      setPracticeChapters(
        initialState(),
        ["tw.civil.contract-effects"],
        ["tw.civil.code.art250"],
      ),
      30,
    );
    const q = state.content.questions.find(
      (q) => q.id === state.session!.queue[0],
    )!;
    state = submitAnswer(
      state,
      { blanks: q.acceptedAnswers!.map((a) => a[0]) },
      false,
    );
    state = startSession(finishSession(state), 30);
    expect(
      state.content.questions.find((r) => r.id === state.session!.queue[0])!
        .type,
    ).not.toBe(q.type);
  });
  it("places article 245-1 in the contract subsection, without mixing it into preservation", () => {
    expect(
      hierarchyStatutes(bundledPack, "obligations.preservation").map(
        (s) => s.id,
      ),
    ).not.toContain("tw.civil.code.art245-1");
    expect(statutePath(bundledPack, "tw.civil.code.art245")).toContain(
      "第三款 保全",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art245-1")).toContain(
      "第四款 契約",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art166")).toContain(
      "第一款 契約",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art47")).toContain(
      "第二款 社團",
    );
  });
  it("can select and queue the last requested article", () => {
    const state = startSession(
      setPracticeChapters(
        initialState(),
        ["tw.civil.contract-effects"],
        ["tw.civil.code.art250"],
      ),
      30,
    );
    expect(state.session!.queue.length).toBeGreaterThan(0);
    expect(
      state.session!.queue.every((id) => id.startsWith("q.civil.250.")),
    ).toBe(true);
  });
});
