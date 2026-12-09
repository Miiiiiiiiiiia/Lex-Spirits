import { companionStage, companionRules } from "../engine/companion";
import { openDB } from "idb";
import { z } from "zod";
import { bundledPack, mergePack } from "../data/content";
import {
  PackSchema,
  StatuteSchema,
  validatePack,
  type ContentPack,
  type Statute,
} from "../engine/schema";
import {
  freshPoint,
  updatePoint,
  makeQueue,
  type PointProgress,
  type AnswerInput,
  grade,
} from "../engine/memory";
import balance from "../data/game-balance.json";
import spirits from "../data/spirits.json";
export interface SessionAnswer {
  questionVersion: string;
  questionId: string;
  correct: boolean;
  hinted: boolean;
  at: number;
  xp: number;
  crystals: number;
  input: AnswerInput;
}
export interface Session {
  startStage: number;
  startXp?: number;
  id: string;
  duration: 30 | 60 | 180;
  queue: string[];
  index: number;
  startedAt: number;
  answers: SessionAnswer[];
}
export interface GameState {
  companionId: string;
  spiritStages: Record<string, number>;
  contentHistory: Statute[];
  schemaVersion: 2;
  revision: number;
  progress: {
    demo: Record<string, PointProgress>;
    formal: Record<string, PointProgress>;
  };
  xp: number;
  crystals: number;
  ownedDecorations: string[];
  equippedDecoration: string | null;
  stage: number;
  session: Session | null;
  lastSession: Session | null;
  seenEvents: string[];
  content: ContentPack;
  settings: {
    sound: boolean;
    vibration: boolean;
    reducedMotion: boolean;
    enabledChapters: string[];
    enabledStatuteIds?: string[];
  };
}
export function initialState(): GameState {
  return {
    companionId: spirits.find((s) => s.available)!.id,
    spiritStages: { [spirits.find((s) => s.available)!.id]: 0 },
    contentHistory: [],
    schemaVersion: 2,
    revision: 0,
    progress: { demo: {}, formal: {} },
    xp: 0,
    crystals: 0,
    ownedDecorations: [],
    equippedDecoration: null,
    stage: 0,
    session: null,
    lastSession: null,
    seenEvents: [],
    content: bundledPack,
    settings: {
      sound: false,
      vibration: false,
      reducedMotion: false,
      enabledChapters: ["tw.civil.tort"],
    },
  };
}
const Point = z.object({
  attempts: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  lastAttempt: z.number().nullable(),
  lastCorrect: z.number().nullable(),
  streak: z.number().int().nonnegative(),
  types: z.array(z.enum(["single", "multi", "match", "error", "recall"])),
  hinted: z.number().int().nonnegative(),
  selfRated: z.number().int().nonnegative(),
  objective: z.number().int().nonnegative(),
  dueAt: z.number().nonnegative(),
  step: z.number().int().min(0).max(4),
  successfulDays: z.array(z.string()),
  evidenceKeys: z.array(z.string()),
  rewardDays: z.array(z.string()),
  tier: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
  ]),
  unpromptedDays: z.array(z.string()),
  delayedDays: z.array(z.string()),
  needsRecheck: z.boolean(),
  contentVersion: z.string(),
});
const Input = z.object({
  blanks: z.array(z.string()).optional(),
  errorIndex: z.number().int().optional(),
  matches: z.record(z.string()).optional(),
});
const SessionSchema = z.object({
  startStage: z.number().default(0),
  startXp: z.number().nonnegative().optional(),
  id: z.string(),
  duration: z.union([z.literal(30), z.literal(60), z.literal(180)]),
  queue: z.array(z.string()).max(20),
  index: z.number().int().nonnegative(),
  startedAt: z.number(),
  answers: z.array(
    z.object({
      questionVersion: z.string().default("legacy-unknown"),
      questionId: z.string(),
      correct: z.boolean(),
      hinted: z.boolean(),
      at: z.number(),
      xp: z.number().nonnegative(),
      crystals: z.number().nonnegative(),
      input: Input,
    }),
  ),
});
const StateSchema = z.object({
  companionId: z.string().default(spirits.find((s) => s.available)!.id),
  spiritStages: z.record(z.number().int().min(0).max(4)).default({}),
  contentHistory: z.array(StatuteSchema).default([]),
  schemaVersion: z.literal(2),
  revision: z.number().int().nonnegative(),
  progress: z.object({ demo: z.record(Point), formal: z.record(Point) }),
  xp: z.number().nonnegative(),
  crystals: z.number().nonnegative(),
  ownedDecorations: z.array(z.string()).default([]),
  equippedDecoration: z.string().nullable().default(null),
  stage: z.number().int().min(0).max(4),
  session: SessionSchema.nullable(),
  lastSession: SessionSchema.nullable(),
  seenEvents: z.array(z.string()),
  content: PackSchema,
  settings: z.object({
    sound: z.boolean(),
    vibration: z.boolean(),
    reducedMotion: z.boolean(),
    enabledChapters: z.array(z.string()),
    enabledStatuteIds: z.array(z.string()).min(1).optional(),
  }),
});
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== "object") throw Error("存檔格式錯誤");
  const r = structuredClone(raw) as Record<string, unknown>;
  if (r.schemaVersion === 1) {
    r.schemaVersion = 2;
    r.progress = { demo: r.points ?? {}, formal: {} };
    delete r.points;
    r.revision = r.revision ?? 0;
    r.content = r.content ?? bundledPack;
    r.seenEvents = r.seenEvents ?? [];
  }
  const state = StateSchema.parse(r) as GameState;
  validatePack(state.content);
  for (const session of [state.session, state.lastSession])
    if (
      session &&
      (session.index > session.queue.length ||
        session.answers.length > session.queue.length ||
        session.queue.some(
          (id) => !state.content.questions.some((q) => q.id === id),
        ))
    )
      throw Error("存檔試煉指向不存在的題目");
  if (
    new Set(state.ownedDecorations).size !== state.ownedDecorations.length ||
    (state.equippedDecoration &&
      !state.ownedDecorations.includes(state.equippedDecoration))
  )
    throw Error("裝飾收藏紀錄不完整");
  refreshCompanion(state);
  return state;
}
function refreshCompanion(state: GameState) {
  state.stage = Math.max(
    state.stage,
    state.spiritStages[state.companionId] ?? 0,
    companionStage(state.xp),
  );
  state.spiritStages[state.companionId] = state.stage;
}
export function equipDecoration(
  state: GameState,
  id: string | null,
): GameState {
  if (
    id &&
    (!companionRules.decorations.some((d) => d.id === id) ||
      !state.ownedDecorations.includes(id))
  )
    throw Error("請先兌換這款裝飾");
  return { ...state, equippedDecoration: id };
}
export function purchaseDecoration(state: GameState, id: string): GameState {
  const item = companionRules.decorations.find((d) => d.id === id);
  if (!item) throw Error("找不到這款裝飾");
  if (state.ownedDecorations.includes(id)) return equipDecoration(state, id);
  if (state.crystals < item.price)
    throw Error(`結晶不足，還差${item.price - state.crystals}顆`);
  return {
    ...state,
    crystals: state.crystals - item.price,
    ownedDecorations: [...state.ownedDecorations, id],
    equippedDecoration: id,
  };
}
const db = () =>
  openDB("lex-spirits", 2, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("state"))
        database.createObjectStore("state");
    },
  });
export async function loadGame() {
  const d = await db();
  const raw = await d.get("state", "game");
  const state = raw ? migrate(raw) : initialState();
  const outdated = ["0.1.0", "0.2.0", "0.3.0", "0.4.0"].includes(
    state.content.version,
  );
  const compatibleSession = state.session?.queue.every((id) => {
    const old = state.content.questions.find((q) => q.id === id);
    const incoming = bundledPack.questions.find((q) => q.id === id);
    return old && incoming && JSON.stringify(old) === JSON.stringify(incoming);
  });
  if (outdated && (!state.session || compatibleSession)) {
    const active = state.session;
    const updated = importContent({ ...state, session: null }, bundledPack);
    updated.session = active;
    await d.put("state", updated, "game");
    return updated;
  }
  if (
    !raw ||
    raw.stage !== state.stage ||
    !Array.isArray(raw.ownedDecorations) ||
    !("equippedDecoration" in raw)
  )
    await d.put("state", state, "game");
  return state;
}
export async function saveGame(state: GameState) {
  const d = await db();
  await d.put("state", state, "game");
}
export async function transactGame(
  change: (state: GameState) => GameState,
): Promise<GameState> {
  const d = await db();
  const tx = d.transaction("state", "readwrite");
  const current = await tx.store.get("game");
  const next = change(current ? migrate(current) : initialState());
  next.revision++;
  await tx.store.put(next, "game");
  await tx.done;
  return next;
}
export function setPracticeChapters(
  state: GameState,
  chapters: string[],
  statuteIds?: string[],
): GameState {
  if (
    !chapters.length ||
    chapters.some(
      (id) =>
        !state.content.questions.some(
          (q) => q.mode === "formal" && q.chapterId === id,
        ),
    )
  )
    throw Error("請選擇有題目的練習範圍");
  if (
    statuteIds &&
    (!statuteIds.length ||
      statuteIds.some(
        (id) =>
          !state.content.knowledgePoints.some(
            (k) =>
              k.statuteId === id &&
              chapters.includes(k.chapterId) &&
              state.content.questions.some(
                (q) =>
                  q.mode === "formal" && q.knowledgePointIds.includes(k.id),
              ),
          ),
      ))
  )
    throw Error("請選擇有題目的法條");
  const selected = [...new Set(chapters)];
  if (
    selected.length === state.settings.enabledChapters.length &&
    selected.every((id) => state.settings.enabledChapters.includes(id)) &&
    JSON.stringify(statuteIds ? [...new Set(statuteIds)].sort() : null) ===
      JSON.stringify(
        state.settings.enabledStatuteIds
          ? [...state.settings.enabledStatuteIds].sort()
          : null,
      )
  )
    return state;
  const next = state.session ? finishSession(state) : structuredClone(state);
  next.settings.enabledChapters = selected;
  next.settings.enabledStatuteIds = statuteIds
    ? [...new Set(statuteIds)]
    : undefined;
  return next;
}
export function startSession(
  state: GameState,
  duration: 30 | 60 | 180,
  now = Date.now(),
): GameState {
  if (state.session) {
    const valid = state.session.queue.slice(state.session.index).every((id) => {
      const q = state.content.questions.find((q) => q.id === id);
      return (
        q &&
        state.settings.enabledChapters.includes(q.chapterId) &&
        (!state.settings.enabledStatuteIds ||
          q.knowledgePointIds.every((id) =>
            state.settings.enabledStatuteIds!.includes(
              state.content.knowledgePoints.find((k) => k.id === id)!.statuteId,
            ),
          ))
      );
    });
    if (valid) return state;
    state = finishSession(state);
  }
  const next = structuredClone(state);
  const queue = makeQueue(
    {
      ...next.content,
      questions: next.content.questions.filter(
        (q) =>
          !next.settings.enabledStatuteIds ||
          q.knowledgePointIds.every((id) =>
            next.settings.enabledStatuteIds!.includes(
              next.content.knowledgePoints.find((k) => k.id === id)!.statuteId,
            ),
          ),
      ),
    },
    next.progress.formal,
    "formal",
    next.settings.enabledChapters,
    balance.sessionTargets[
      String(duration) as keyof typeof balance.sessionTargets
    ],
    now,
  );
  if (!queue.length) throw Error("啟用章節中沒有可用的正式題目");
  next.session = {
    startStage: next.stage,
    startXp: next.xp,
    id: crypto.randomUUID(),
    duration,
    queue,
    index: 0,
    startedAt: now,
    answers: [],
  };
  return next;
}
export function submitAnswer(
  state: GameState,
  input: AnswerInput,
  hinted: boolean,
  now = Date.now(),
): GameState {
  const next = structuredClone(state),
    s = next.session;
  if (!s) throw Error("尚未開始試煉");
  const event = `${s.id}:${s.index}`;
  if (next.seenEvents.includes(event)) return state;
  const q = next.content.questions.find((q) => q.id === s.queue[s.index]);
  if (!q) throw Error("找不到試煉題目");
  const correct = grade(q, input);
  let xp = 0,
    crystals = 0;
  for (const id of q.knowledgePointIds) {
    const kp = next.content.knowledgePoints.find((k) => k.id === id)!;
    const version = next.content.statutes.find(
      (l) => l.id === kp.statuteId,
    )!.version;
    const result = updatePoint(
      next.progress[q.mode][id] ?? freshPoint(version),
      {
        at: now,
        correct,
        hinted,
        assessment: "objective",
        type: q.type,
        unprompted: false,
      },
    );
    next.progress[q.mode][id] = result.point;
    if (result.rewarded) {
      xp += balance.xpPerNewPointPerDay;
      crystals += balance.crystalsPerNewPointPerDay;
    }
  }
  next.xp += xp;
  next.crystals += crystals;
  next.seenEvents.push(event);
  next.seenEvents = next.seenEvents.slice(-2000);
  s.answers.push({
    questionVersion: q.version,
    questionId: q.id,
    correct,
    hinted,
    at: now,
    xp,
    crystals,
    input,
  });
  refreshCompanion(next);
  return next;
}
export function advanceSession(state: GameState): GameState {
  const next = structuredClone(state);
  if (!next.session) return next;
  if (next.session.answers.length <= next.session.index) return next;
  next.session.index++;
  if (next.session.index >= next.session.queue.length) {
    next.lastSession = next.session;
    next.session = null;
  }
  return next;
}
export function finishSession(state: GameState): GameState {
  const next = structuredClone(state);
  next.lastSession = next.session;
  next.session = null;
  return ["0.1.0", "0.2.0", "0.3.0", "0.4.0"].includes(next.content.version)
    ? importContent(next, bundledPack)
    : next;
}
export function importContent(state: GameState, raw: unknown): GameState {
  const incoming = validatePack(raw);
  const next = structuredClone(state);
  if (next.session) throw Error("請先結束或完成目前試煉，再更新題庫");
  for (const law of incoming.statutes) {
    const old = next.content.statutes.find((s) => s.id === law.id);
    if (
      old &&
      (old.version !== law.version ||
        JSON.stringify(old.nodes) !== JSON.stringify(law.nodes))
    ) {
      next.contentHistory.push(old);
      for (const kp of next.content.knowledgePoints.filter(
        (k) => k.statuteId === law.id,
      ))
        for (const mode of ["demo", "formal"] as const) {
          const p = next.progress[mode][kp.id];
          if (p) {
            p.needsRecheck = true;
            p.dueAt = 0;
            p.contentVersion = law.version;
          }
        }
    }
  }
  for (const kp of incoming.knowledgePoints) {
    const old = next.content.knowledgePoints.find((k) => k.id === kp.id);
    if (old && (old.summary !== kp.summary || old.nodeId !== kp.nodeId))
      for (const mode of ["demo", "formal"] as const) {
        const p = next.progress[mode][kp.id];
        if (p) {
          p.needsRecheck = true;
          p.dueAt = 0;
        }
      }
  }
  next.content = mergePack(next.content, incoming);
  return next;
}
export function makeBackup(state: GameState) {
  return {
    format: "lex-spirits-backup",
    version: 2,
    exportedAt: new Date().toISOString(),
    state,
  };
}
export function readBackup(raw: unknown) {
  const wrapper = z
    .object({
      format: z.literal("lex-spirits-backup"),
      version: z.union([z.literal(1), z.literal(2)]),
      state: z.unknown(),
    })
    .parse(raw);
  return migrate(wrapper.state);
}
