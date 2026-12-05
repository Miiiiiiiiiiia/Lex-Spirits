import { describe, it, expect } from "vitest";
import { bundledPack, demoPack } from "../src/data/content";
import { validatePack } from "../src/engine/schema";
import {
  importContent,
  setPracticeChapters,
  initialState,
  startSession,
  submitAnswer,
} from "../src/storage/game";
import { freshPoint } from "../src/engine/memory";
describe("explicit user-authorized release", () => {
  it("releases every scoped article while retaining unverified provenance", () => {
    expect(bundledPack.statutes).toHaveLength(264);
    expect(bundledPack.questions).toHaveLength(550);
    expect(
      bundledPack.questions.every(
        (q) =>
          q.mode === "formal" &&
          q.source.verification === "user-provided-unverified" &&
          q.source.checkedAt === null &&
          q.reviewStatus === "user-authorized",
      ),
    ).toBe(true);
    expect(
      bundledPack.statutes.every(
        (s) =>
          s.source.amendedAt === null &&
          s.legalStatus === "effective-unverified",
      ),
    ).toBe(true);
    const copy = structuredClone(bundledPack);
    delete copy.questions[0].releaseApproval;
    expect(() => validatePack(copy)).toThrow();
  });
  it("keeps prior demo evidence separate when upgrading and answering formal questions", () => {
    const old = initialState();
    old.content = demoPack;
    old.progress.demo["kp.civil.184.fault"] = freshPoint("demo-1");
    const upgraded = importContent(old, bundledPack);
    expect(upgraded.progress.demo["kp.civil.184.fault"]).toBeDefined();
    expect(upgraded.progress.formal).toEqual({});
    const session = startSession(upgraded, 30);
    const q = session.content.questions.find(
      (q) => q.id === session.session!.queue[0],
    )!;
    const answered = submitAnswer(
      session,
      { blanks: q.acceptedAnswers!.map((a) => a[0]) },
      false,
    );
    expect(Object.keys(answered.progress.formal)).toHaveLength(1);
    expect(answered.progress.demo["kp.civil.184.fault"].attempts).toBe(0);
  });
});

describe("chapter coverage scheduling", () => {
  it("gives new articles room while retaining an overdue review slot", async () => {
    const { makeQueue } = await import("../src/engine/memory");
    const progress: Record<string, ReturnType<typeof freshPoint>> = {};
    for (const k of bundledPack.knowledgePoints.filter(
      (k) => k.statuteId === "tw.civil.code.art184",
    ))
      progress[k.id] = {
        ...freshPoint(),
        attempts: 2,
        tier: 1,
        dueAt: Date.now() - 1,
      };
    const ids = makeQueue(
      bundledPack,
      progress,
      "formal",
      ["tw.civil.tort"],
      8,
      Date.now(),
    );
    const articles = ids.map((id) => {
      const q = bundledPack.questions.find((q) => q.id === id)!;
      return bundledPack.knowledgePoints.find(
        (k) => k.id === q.knowledgePointIds[0],
      )!.statuteId;
    });
    expect(articles[0]).toBe("tw.civil.code.art184");
    expect(articles[1]).not.toBe("tw.civil.code.art184");
    expect(new Set(articles).size).toBeGreaterThanOrEqual(4);
  });
});

describe("scope switch while a trial is paused", () => {
  it("archives the old queue, retains earned progress and starts only the selected range", () => {
    let state = startSession(initialState(), 30);
    const q = state.content.questions.find(
      (q) => q.id === state.session!.queue[0],
    )!;
    state = submitAnswer(
      state,
      { blanks: q.acceptedAnswers!.map((a) => a[0]) },
      false,
    );
    const progress = structuredClone(state.progress);
    const xp = state.xp;
    const changed = setPracticeChapters(state, ["tw.civil.damages"]);
    expect(changed.session).toBeNull();
    expect(changed.lastSession?.answers).toHaveLength(1);
    expect(changed.progress).toEqual(progress);
    expect(changed.xp).toBe(xp);
    const started = startSession(changed, 30);
    expect(
      started.session!.queue.every(
        (id) =>
          started.content.questions.find((q) => q.id === id)!.chapterId ===
          "tw.civil.damages",
      ),
    ).toBe(true);
  });
  it("rejects out-of-range persisted queues when resuming older saves", () => {
    const state = startSession(initialState(), 30);
    state.settings.enabledChapters = ["tw.civil.damages"];
    const resumed = startSession(state, 30);
    expect(resumed.session!.id).not.toBe(state.session!.id);
    expect(
      resumed.session!.queue.every(
        (id) =>
          resumed.content.questions.find((q) => q.id === id)!.chapterId ===
          "tw.civil.damages",
      ),
    ).toBe(true);
  });
});
