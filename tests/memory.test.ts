import { describe, it, expect } from "vitest";
import {
  freshPoint,
  updatePoint,
  evolution,
  grade,
  makeQueue,
  eligibleQuestions,
} from "../src/engine/memory";
import { demoPack as bundledPack } from "../src/data/content";
import {
  initialState,
  startSession,
  submitAnswer,
  advanceSession,
  makeBackup,
  readBackup,
  importContent,
  migrate,
} from "../src/storage/game";
import { validatePack } from "../src/engine/schema";
const day = 86400000,
  now = new Date("2026-01-01T12:00:00Z").getTime();
const evidence = {
  at: now,
  correct: true,
  hinted: false,
  assessment: "objective" as const,
  type: "single" as const,
  unprompted: false,
};
describe("objective answer grading", () => {
  it("grades all single blanks, accepts normalized whitespace and rejects missing or wrong words", () => {
    const q = bundledPack.questions.find((q) => q.type === "multi")!;
    const a = q.acceptedAnswers!.map((a) => a[0]);
    expect(grade(q, { blanks: a })).toBe(true);
    expect(grade(q, { blanks: a.map((s) => " " + s + " ") })).toBe(true);
    expect(grade(q, { blanks: [a[0]] })).toBe(false);
    expect(grade(q, { blanks: ["重大過失", a[1]] })).toBe(false);
  });
  it("requires both the error location and correction", () => {
    const q = bundledPack.questions.find((q) => q.type === "error")!;
    expect(
      grade(q, {
        errorIndex: q.errorIndex,
        blanks: q.acceptedAnswers!.map((a) => a[0]),
      }),
    ).toBe(true);
    expect(
      grade(q, { errorIndex: 0, blanks: q.acceptedAnswers!.map((a) => a[0]) }),
    ).toBe(false);
  });
  it("requires complete unique matching", () => {
    const q = bundledPack.questions.find((q) => q.type === "match")!;
    expect(
      grade(q, {
        matches: Object.fromEntries(q.pairs!.map((p) => [p.id, p.id])),
      }),
    ).toBe(true);
    expect(grade(q, { matches: {} })).toBe(false);
  });
});
describe("explainable spaced repetition", () => {
  it("schedules 1,3,7,14,30 days only after delayed success", () => {
    let p = freshPoint();
    let at = now;
    for (const expected of [1, 3, 7, 14, 30]) {
      p = updatePoint(p, { ...evidence, at }).point;
      expect(p.dueAt - at).toBe(expected * day);
      at = p.dueAt;
    }
  });
  it("does not promote repeated easy questions or grant repeated resources", () => {
    let { point: p, rewarded } = updatePoint(freshPoint(), evidence);
    expect(rewarded).toBe(true);
    const due = p.dueAt;
    for (let i = 0; i < 100; i++) {
      const r = updatePoint(p, { ...evidence, at: now + i + 1 });
      p = r.point;
      expect(r.rewarded).toBe(false);
    }
    expect(p.successfulDays).toHaveLength(1);
    expect(p.evidenceKeys).toHaveLength(1);
    expect(p.tier).toBe(1);
    expect(p.dueAt).toBe(due);
    expect(evolution([p, p, p])).toBe(1);
  });
  it("records hints and self-report separately without mastery evidence", () => {
    const hinted = updatePoint(freshPoint(), { ...evidence, hinted: true });
    expect(hinted.point.tier).toBe(0);
    expect(hinted.rewarded).toBe(false);
    const self = updatePoint(freshPoint(), {
      ...evidence,
      assessment: "self",
      type: "recall",
      unprompted: true,
    });
    expect(self.point.selfRated).toBe(1);
    expect(self.point.tier).toBe(0);
    expect(self.point.successfulDays).toHaveLength(0);
  });
  it("treats context blanks as cued, never unaided recall", () => {
    expect(
      updatePoint(freshPoint(), { ...evidence, type: "multi" }).point.tier,
    ).toBe(2);
  });
  it("schedules failures in ten minutes and does not endlessly repeat them", () => {
    const p = updatePoint(freshPoint(), { ...evidence, correct: false }).point;
    expect(p.dueAt - now).toBe(600000);
    const q = makeQueue(bundledPack, {}, "demo", ["tw.civil.tort"], 8, now);
    expect(q.length).toBeGreaterThanOrEqual(5);
    expect(new Set(q).size).toBe(q.length);
    const types = new Set(
      q.map((id) => bundledPack.questions.find((x) => x.id === id)!.type),
    );
    expect(types.size).toBe(4);
    for (let i = 1; i < q.length; i++) {
      const a = bundledPack.questions.find((x) => x.id === q[i - 1])!,
        b = bundledPack.questions.find((x) => x.id === q[i])!;
      expect(
        b.knowledgePointIds.every((id) => !a.knowledgePointIds.includes(id)),
      ).toBe(true);
    }
  });
  it("prioritizes overdue points", () => {
    const p = {
      ...freshPoint(),
      dueAt: now - 100,
      attempts: 2,
      tier: 2 as const,
    };
    const ids = makeQueue(
      bundledPack,
      { "kp.civil.184.proviso": p },
      "demo",
      ["tw.civil.tort"],
      2,
      now,
    );
    expect(
      bundledPack.questions.find((q) => q.id === ids[0])!.knowledgePointIds,
    ).toContain("kp.civil.184.proviso");
  });
});
describe("evolution evidence", () => {
  it("requires distinct points to hatch, dates and types to grow", () => {
    const a = updatePoint(freshPoint(), evidence).point;
    expect(evolution([a, freshPoint()])).toBe(0);
    expect(evolution([a, a])).toBe(1);
    const b = updatePoint(a, {
      ...evidence,
      at: now + day,
      type: "multi",
    }).point;
    expect(evolution([b, b, b])).toBe(2);
    expect(evolution([a, a, a])).toBe(1);
  });
  it("does not unlock final forms through phase one types, even over many days", () => {
    let p = freshPoint();
    for (let i = 0; i < 50; i++)
      p = updatePoint(p, {
        ...evidence,
        at: now + i * 31 * day,
        type: i % 2 ? "multi" : "single",
      }).point;
    expect(p.tier).toBe(2);
    expect(evolution([p, p, p])).toBe(2);
  });
  it("requires objective delayed unaided evidence for final form", () => {
    let p = freshPoint();
    p = updatePoint(p, { ...evidence, type: "single" }).point;
    p = updatePoint(p, { ...evidence, type: "multi", at: now + day }).point;
    p = updatePoint(p, {
      ...evidence,
      type: "recall",
      unprompted: true,
      at: now + 4 * day,
    }).point;
    p = updatePoint(p, {
      ...evidence,
      type: "recall",
      unprompted: true,
      at: now + 11 * day,
    }).point;
    expect(p.tier).toBe(4);
    expect(evolution([p, p, p])).toBe(4);
  });
});
describe("save, migration and content identity", () => {
  it("resumes completed answers and protects against duplicate submissions", () => {
    let state = startSession(initialState(), 30, now);
    const q = state.content.questions.find(
      (q) => q.id === state.session!.queue[0],
    )!;
    state = submitAnswer(
      state,
      { blanks: q.acceptedAnswers!.map((a) => a[0]) },
      false,
      now,
    );
    const twice = submitAnswer(state, { blanks: [] }, false, now);
    expect(twice).toEqual(state);
    const restored = readBackup(makeBackup(state));
    expect(restored).toEqual(state);
    expect(advanceSession(restored).session!.index).toBe(1);
    expect(Object.keys(restored.progress.formal)).toHaveLength(1);
    expect(restored.progress.demo).toEqual({});
  });
  it("migrates version one without discarding unknown point IDs", () => {
    const current = initialState();
    const { schemaVersion, progress, ...rest } = current;
    const migrated = migrate({
      ...rest,
      schemaVersion: 1,
      points: { "kp.unknown.preserved": freshPoint() },
    });
    expect(migrated.progress.demo["kp.unknown.preserved"]).toBeDefined();
    expect(migrated.schemaVersion).toBe(2);
  });
  it("flags changed legal content and retains attempts", () => {
    const state = initialState();
    state.progress.demo["kp.civil.184.fault"] = updatePoint(
      freshPoint(),
      evidence,
    ).point;
    const pack = structuredClone(state.content);
    pack.statutes[0].version = "release-2";
    const next = importContent(state, pack);
    expect(next.progress.demo["kp.civil.184.fault"].attempts).toBe(1);
    expect(next.progress.demo["kp.civil.184.fault"].needsRecheck).toBe(true);
    expect(next.progress.demo["kp.civil.184.fault"].dueAt).toBe(0);
  });
  it("rejects future versions and invalid restore formats", () => {
    expect(() => readBackup({})).toThrow();
    expect(() => migrate({ ...initialState(), schemaVersion: 99 })).toThrow();
  });
});
describe("legal data review gate", () => {
  it("validates all demo content but serves no unreviewed formal questions", () => {
    expect(validatePack(bundledPack).questions).toHaveLength(12);
    expect(
      eligibleQuestions(bundledPack, "formal", ["tw.civil.tort"]),
    ).toHaveLength(0);
  });
  it("rejects duplicate IDs, missing references, missing accepted answers and fake formal promotion", () => {
    const p = structuredClone(bundledPack);
    p.questions.push(p.questions[0]);
    expect(() => validatePack(p)).toThrow();
    const missing = structuredClone(bundledPack);
    missing.questions[0].knowledgePointIds = ["kp.missing"];
    expect(() => validatePack(missing)).toThrow();
    const blank = structuredClone(bundledPack);
    blank.questions[0].acceptedAnswers = [];
    expect(() => validatePack(blank)).toThrow();
    const formal = structuredClone(bundledPack);
    formal.questions[0].mode = "formal";
    expect(() => validatePack(formal)).toThrow();
  });
});
describe("multi-law world architecture", () => {
  it("accepts another law with the same article number and preserves separate point identity", () => {
    const p = structuredClone(bundledPack);
    p.catalog.subjects.push({ id: "tw.test.subject", name: "測試科目" });
    p.catalog.laws.push({
      id: "tw.test.code",
      subjectId: "tw.test.subject",
      name: "測試法規",
      officialCode: "TEST",
    });
    p.catalog.chapters.push({
      id: "tw.test.chapter",
      lawId: "tw.test.code",
      name: "測試章節",
      enabled: false,
    });
    const law = structuredClone(p.statutes[0]);
    law.id = "tw.test.code.art184";
    law.lawId = "tw.test.code";
    law.chapterId = "tw.test.chapter";
    law.nodes = law.nodes.map((n) => ({
      ...n,
      id: n.id.replace("tw.civil.code", "tw.test.code"),
    }));
    p.statutes.push(law);
    const k = structuredClone(p.knowledgePoints[0]);
    k.id = "kp.test.184.fault";
    k.statuteId = law.id;
    k.nodeId = law.nodes[0].id;
    k.chapterId = law.chapterId;
    k.confusableIds = [];
    p.knowledgePoints.push(k);
    const valid = validatePack(p);
    expect(valid.statutes.filter((s) => s.number === 184)).toHaveLength(2);
    expect(valid.knowledgePoints.find((x) => x.id === k.id)!.statuteId).toBe(
      law.id,
    );
  });
});
