import { describe, it, expect } from "vitest";
import { bundledPack, demoPack } from "../src/data/content";
import { validatePack } from "../src/engine/schema";
import {
  importContent,
  initialState,
  startSession,
  submitAnswer,
} from "../src/storage/game";
import { freshPoint } from "../src/engine/memory";
describe("explicit user-authorized release", () => {
  it("releases every scoped article while retaining unverified provenance", () => {
    expect(bundledPack.statutes).toHaveLength(26);
    expect(bundledPack.questions).toHaveLength(63);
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
