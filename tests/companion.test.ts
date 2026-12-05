import { describe, it, expect } from "vitest";
import { companionLevel, companionStage } from "../src/engine/companion";
import {
  initialState,
  migrate,
  startSession,
  submitAnswer,
  advanceSession,
  setPracticeChapters,
  purchaseDecoration,
  equipDecoration,
  makeBackup,
  readBackup,
} from "../src/storage/game";
import { freshPoint } from "../src/engine/memory";
describe("companion growth independent of legal mastery", () => {
  it("uses explicit level and five-form experience boundaries", () => {
    expect([0, 39, 40, 79, 80].map(companionLevel)).toEqual([1, 1, 2, 2, 3]);
    expect(
      [0, 15, 16, 119, 120, 319, 320, 639, 640].map(companionStage),
    ).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
  });
  it("hatches from correct damages answers without any 184 evidence", () => {
    let state = startSession(
      setPracticeChapters(initialState(), ["tw.civil.damages"]),
      30,
    );
    for (let i = 0; i < 2; i++) {
      const q = state.content.questions.find(
        (q) => q.id === state.session!.queue[state.session!.index],
      )!;
      state = submitAnswer(
        state,
        {
          blanks: q.acceptedAnswers!.map((a) => a[0]),
          errorIndex: q.errorIndex,
        },
        false,
      );
      if (i === 0) state = advanceSession(state);
    }
    expect(state.xp).toBe(16);
    expect(state.stage).toBe(1);
    expect(state.crystals).toBe(4);
    expect(
      Object.keys(state.progress.formal).every(
        (id) => !id.startsWith("kp.civil.184."),
      ),
    ).toBe(true);
  });
  it("migrates old experience immediately without inventing memory evidence or losing currency", () => {
    const old: any = initialState();
    old.xp = 640;
    old.crystals = 91;
    old.stage = 0;
    old.progress.formal["kp.civil.184.fault"] = freshPoint();
    const before = structuredClone(old.progress);
    delete old.ownedDecorations;
    delete old.equippedDecoration;
    const current = migrate(old);
    expect(current.stage).toBe(4);
    expect(companionLevel(current.xp)).toBe(17);
    expect(current.crystals).toBe(91);
    expect(current.progress).toEqual(before);
    expect(current.ownedDecorations).toEqual([]);
    expect(current.equippedDecoration).toBeNull();
    expect(migrate({ ...initialState(), xp: 16, stage: 2 }).stage).toBe(2);
  });
  it("adds levels from all-law rewards but does not reward wrong, hinted, or duplicate answers", () => {
    const initial = { ...initialState(), xp: 112 };
    const session = startSession(
      setPracticeChapters(initial, ["tw.civil.general"]),
      30,
    );
    const q = session.content.questions.find(
      (q) => q.id === session.session!.queue[0],
    )!;
    const answer = {
      blanks: q.acceptedAnswers!.map((a) => a[0]),
      errorIndex: q.errorIndex,
    };
    const correct = submitAnswer(session, answer, false);
    expect(correct.xp).toBe(120);
    expect(correct.stage).toBe(2);
    expect(companionLevel(correct.xp)).toBe(4);
    expect(submitAnswer(correct, answer, false)).toEqual(correct);
    expect(submitAnswer(session, answer, true).xp).toBe(112);
    expect(submitAnswer(session, { blanks: ["錯誤"] }, false).xp).toBe(112);
  });
});
describe("crystal decoration exchange", () => {
  it("charges once, equips real owned items, and refuses insufficient funds", () => {
    const original = migrate({ ...initialState(), xp: 120, crystals: 100 });
    const lantern = purchaseDecoration(original, "decor.moon-lantern");
    expect(lantern.crystals).toBe(68);
    expect(lantern.equippedDecoration).toBe("decor.moon-lantern");
    const repeated = purchaseDecoration(lantern, "decor.moon-lantern");
    expect(repeated.crystals).toBe(68);
    expect(repeated.ownedDecorations).toHaveLength(1);
    const fern = purchaseDecoration(repeated, "decor.fern-planter");
    expect(fern.crystals).toBe(20);
    expect(fern.equippedDecoration).toBe("decor.fern-planter");
    expect(() => purchaseDecoration(fern, "decor.star-globe")).toThrow(
      "結晶不足",
    );
    expect(() => equipDecoration(fern, "decor.star-globe")).toThrow("請先兌換");
    expect(equipDecoration(fern, null).crystals).toBe(20);
    expect(equipDecoration(fern, "decor.moon-lantern").crystals).toBe(20);
    expect(fern.xp).toBe(original.xp);
    expect(fern.stage).toBe(original.stage);
    expect(fern.progress).toEqual(original.progress);
    expect(readBackup(makeBackup(fern))).toEqual(fern);
  });
  it("rejects corrupt equipment ownership in imported saves", () => {
    expect(() =>
      migrate({ ...initialState(), equippedDecoration: "decor.star-globe" }),
    ).toThrow("裝飾收藏紀錄");
  });
});
