import { describe, it, expect } from "vitest";
import {
  civilHierarchy,
  hierarchyStatutes,
  statutePath,
} from "../src/engine/hierarchy";
import { bundledPack } from "../src/data/content";
import {
  initialState,
  setPracticeChapters,
  startSession,
  makeBackup,
  readBackup,
} from "../src/storage/game";
describe("Civil Code hierarchy and article selection", () => {
  it("keeps five books and the legal parents of tort and damages distinct", () => {
    expect(
      civilHierarchy.filter((n) => n.parentId === "law.civil"),
    ).toHaveLength(5);
    expect(hierarchyStatutes(bundledPack, "obligations.tort")).toHaveLength(18);
    expect(hierarchyStatutes(bundledPack, "obligations.object")).toHaveLength(
      22,
    );
    expect(hierarchyStatutes(bundledPack, "book.general")).toHaveLength(154);
    expect(statutePath(bundledPack, "tw.civil.code.art217")).toContain(
      "第二節 債之標的 → 第217條",
    );
    expect(statutePath(bundledPack, "tw.civil.code.art184")).toContain(
      "第一節 債之發生 → 第五款 侵權行為 → 第184條",
    );
  });
  it("filters a single article, retains the choice in backups, and resets on whole chapter choice", () => {
    const selected = setPracticeChapters(
      initialState(),
      ["tw.civil.damages"],
      ["tw.civil.code.art217"],
    );
    const restored = readBackup(makeBackup(selected));
    expect(restored.settings.enabledStatuteIds).toEqual([
      "tw.civil.code.art217",
    ]);
    const session = startSession(restored, 180);
    expect(session.session!.queue.length).toBeGreaterThan(0);
    expect(
      session.session!.queue.every((id) => {
        const q = session.content.questions.find((q) => q.id === id)!;
        return q.knowledgePointIds.every(
          (id) =>
            session.content.knowledgePoints.find((k) => k.id === id)!
              .statuteId === "tw.civil.code.art217",
        );
      }),
    ).toBe(true);
    const entire = setPracticeChapters(session, ["tw.civil.damages"]);
    expect(entire.session).toBeNull();
    expect(entire.settings.enabledStatuteIds).toBeUndefined();
    expect(() =>
      setPracticeChapters(
        initialState(),
        ["tw.civil.damages"],
        ["tw.civil.code.art184"],
      ),
    ).toThrow();
  });
  it("rejects stale sessions when switching between articles in the same chapter", () => {
    let state = setPracticeChapters(
      initialState(),
      ["tw.civil.damages"],
      ["tw.civil.code.art213"],
    );
    state = startSession(state, 30);
    state.settings.enabledStatuteIds = ["tw.civil.code.art217"];
    const changed = startSession(state, 30);
    expect(changed.session!.id).not.toBe(state.session!.id);
    expect(
      changed.session!.queue.every((id) =>
        changed.content.questions
          .find((q) => q.id === id)!
          .knowledgePointIds[0].startsWith("kp.civil.217."),
      ),
    ).toBe(true);
  });
});
