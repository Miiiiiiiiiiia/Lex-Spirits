import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import batch from "../src/data/through-345-content.json";
import coverage from "../src/data/through-345-coverage.json";
import { bundledPack } from "../src/data/content";
import { grade } from "../src/engine/memory";
import { hierarchyStatutes, statutePath } from "../src/engine/hierarchy";
import {
  initialState,
  setPracticeChapters,
  startSession,
  submitAnswer,
  finishSession,
  importContent,
} from "../src/storage/game";

describe("user-provided foundation extension through article 345", () => {
  it("accounts for every article through 345 and every question belongs to its own article", () => {
    const keys = new Set(
      bundledPack.statutes.map(
        (s) => String(s.number) + (s.suffix ? "-" + s.suffix : ""),
      ),
    );
    expect(keys.size).toBe(359);
    expect(coverage.expectedKeys).toHaveLength(362);
    expect(batch.statutes.map((s) => s.number)).toEqual(
      Array.from({ length: 95 }, (_, i) => 251 + i),
    );
    expect(batch.questions).toHaveLength(190);
    for (const key of coverage.expectedKeys)
      expect(keys.has(key)).toBe(
        !coverage.excluded.some((e) => e.articleKey === key),
      );
    for (const statute of batch.statutes) {
      const points = batch.knowledgePoints
        .filter((k) => k.statuteId === statute.id)
        .map((k) => k.id);
      const qs = batch.questions.filter((q) =>
        q.knowledgePointIds.some((id) => points.includes(id)),
      );
      expect(qs).toHaveLength(2);
      expect(
        qs.every(
          (q) => q.chapterId === statute.chapterId && q.mode === "formal",
        ),
      ).toBe(true);
    }
  });
  it("preserves excerpt positions, provenance and the exact marked occurrence", () => {
    const path = "content/review/civil-through345-user-selected-excerpts.v1";
    const bytes = readFileSync(path + ".json");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      readFileSync(path + ".sha256", "utf8").split(" ")[0],
    );
    const archive = JSON.parse(bytes.toString());
    expect(archive.officialVerified).toBe(false);
    for (const statute of batch.statutes) {
      expect(statute.nodes).toEqual(
        archive.articles.find((a: any) => a.statuteId === statute.id).nodes,
      );
      expect(statute.source.checkedAt).toBeNull();
      expect(statute.reviewStatus).toBe("user-authorized");
    }
    for (const line of readFileSync(
      "content/review/civil-251-345-selected-excerpts.txt",
      "utf8",
    )
      .trim()
      .split("\n")) {
      const key = line.split("|")[0];
      const marked = line.slice(line.indexOf("|", line.indexOf("|") + 1) + 1);
      expect(
        batch.questions.find((q) => q.id === `q.civil.${key}.excerpt.single`)!
          .segments![0],
      ).toBe(marked.split("[[")[0]);
    }
  });
  it("reconstructs all 190 answers into the supplied excerpts, accepts correct answers and rejects mistakes", () => {
    for (const row of batch.questions) {
      const q = bundledPack.questions.find((q) => q.id === row.id)!;
      const kp = batch.knowledgePoints.find(
        (k) => k.id === q.knowledgePointIds[0],
      )!;
      const source = batch.statutes.find((s) => s.id === kp.statuteId)!.nodes[0]
        .text;
      const answers = q.acceptedAnswers!.map((a) => a[0]);
      const reconstructed =
        q.type === "error"
          ? q
              .tokens!.map((t, i) => (i === q.errorIndex ? answers[0] : t))
              .join("")
          : q.segments!.map((s, i) => s + (answers[i] ?? "")).join("");
      expect(reconstructed).toBe(source);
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
  it("keeps chapter and subsection boundaries distinct across 270/271, 293/294, 306/307 and 344/345", () => {
    for (const [node, first, last] of [
      ["obligations.contract-effects", 245, 270],
      ["obligations.multiple-parties", 271, 293],
      ["obligations.transfer", 294, 306],
      ["obligations.extinction", 307, 344],
      ["obligations.payment", 309, 325],
      ["obligations.deposit", 326, 333],
      ["obligations.setoff", 334, 342],
      ["obligations.sale.common", 345, 345],
    ] as const) {
      const rows = hierarchyStatutes(bundledPack, node);
      expect(rows[0].number).toBe(first);
      expect(rows.at(-1)!.number).toBe(last);
    }
    expect(statutePath(bundledPack, "tw.civil.code.art345")).toContain(
      "第二章 各種之債 → 第一節 買賣 → 第一款 通則 → 第345條",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art343")).toContain(
      "第六節 債之消滅 → 第五款 免除",
    );
  });
  it("selects new articles exclusively and preserves previous XP, crystals, decorations and evidence on upgrade", () => {
    let state = startSession(
      setPracticeChapters(
        initialState(),
        ["tw.civil.setoff"],
        ["tw.civil.code.art339"],
      ),
      30,
    );
    expect(
      state.session!.queue.every((id) => id.startsWith("q.civil.339.")),
    ).toBe(true);
    const q = state.content.questions.find(
      (q) => q.id === state.session!.queue[0],
    )!;
    state = submitAnswer(
      state,
      { blanks: q.acceptedAnswers!.map((a) => a[0]), errorIndex: q.errorIndex },
      false,
    );
    state = finishSession(state);
    state.ownedDecorations = ["decor.moon-lantern"];
    state.equippedDecoration = "decor.moon-lantern";
    const upgraded = importContent(state, bundledPack);
    expect(upgraded.xp).toBe(state.xp);
    expect(upgraded.crystals).toBe(state.crystals);
    expect(upgraded.progress).toEqual(state.progress);
    expect(upgraded.equippedDecoration).toBe(state.equippedDecoration);
    const last = startSession(
      setPracticeChapters(
        upgraded,
        ["tw.civil.sale"],
        ["tw.civil.code.art345"],
      ),
      30,
    );
    expect(
      last.session!.queue.every((id) => id.startsWith("q.civil.345.")),
    ).toBe(true);
  });
});
