import type { Question, ContentPack } from "./schema";
import balance from "../data/game-balance.json";
export type EvidenceType = Question["type"] | "recall";
export interface PointProgress {
  attempts: number;
  correct: number;
  lastAttempt: number | null;
  lastCorrect: number | null;
  streak: number;
  types: EvidenceType[];
  hinted: number;
  selfRated: number;
  objective: number;
  dueAt: number;
  step: number;
  successfulDays: string[];
  evidenceKeys: string[];
  rewardDays: string[];
  tier: 0 | 1 | 2 | 3 | 4;
  unpromptedDays: string[];
  delayedDays: string[];
  needsRecheck: boolean;
  contentVersion: string;
}
export interface Evidence {
  at: number;
  correct: boolean;
  hinted: boolean;
  assessment: "objective" | "self";
  type: EvidenceType;
  unprompted: boolean;
}
export function localDay(at: number) {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
export function freshPoint(version = "demo-1"): PointProgress {
  return {
    attempts: 0,
    correct: 0,
    lastAttempt: null,
    lastCorrect: null,
    streak: 0,
    types: [],
    hinted: 0,
    selfRated: 0,
    objective: 0,
    dueAt: 0,
    step: 0,
    successfulDays: [],
    evidenceKeys: [],
    rewardDays: [],
    tier: 0,
    unpromptedDays: [],
    delayedDays: [],
    needsRecheck: false,
    contentVersion: version,
  };
}
export function updatePoint(
  previous: PointProgress,
  e: Evidence,
): { point: PointProgress; rewarded: boolean } {
  const p = structuredClone(previous);
  const day = localDay(e.at);
  const key = `${day}:${e.type}`;
  const firstDay = !p.successfulDays.includes(day);
  const unique = !p.evidenceKeys.includes(key);
  const delayed =
    p.lastCorrect !== null &&
    e.at - p.lastCorrect >= 86400000 &&
    e.at >= p.dueAt;
  p.attempts++;
  p.lastAttempt = e.at;
  if (!p.types.includes(e.type)) p.types.push(e.type);
  if (e.hinted) p.hinted++;
  if (e.assessment === "self") p.selfRated++;
  else p.objective++;
  if (!e.correct) {
    p.streak = 0;
    p.step = 0;
    p.dueAt = e.at + balance.wrongRetryMinutes * 60000;
    return { point: p, rewarded: false };
  }
  p.correct++;
  // A self-report is logged but never creates objective mastery or evolution evidence.
  if (e.assessment === "self") {
    p.dueAt = Math.min(p.dueAt || Infinity, e.at + 86400000);
    return { point: p, rewarded: false };
  }
  const rewarded = !p.rewardDays.includes(day) && !e.hinted;
  if (rewarded) p.rewardDays.push(day);
  if (unique && !e.hinted) {
    p.evidenceKeys.push(key);
    if (firstDay) p.successfulDays.push(day);
    p.streak++;
  }
  const recognition =
    e.type === "single" || e.type === "error" || e.type === "match";
  if (unique && !e.hinted) {
    p.tier = Math.max(p.tier, recognition ? 1 : 2) as PointProgress["tier"];
    if (e.type === "recall" && e.unprompted) {
      if (!p.unpromptedDays.includes(day)) p.unpromptedDays.push(day);
      p.tier = Math.max(p.tier, 3) as PointProgress["tier"];
      if (delayed && p.unpromptedDays.length >= 2) {
        if (!p.delayedDays.includes(day)) p.delayedDays.push(day);
        p.tier = 4;
      }
    }
  }
  if (firstDay) {
    if (!e.hinted) {
      p.step = delayed
        ? Math.min(p.step + 1, balance.intervalDays.length - 1)
        : p.step;
      p.dueAt = e.at + balance.intervalDays[p.step] * 86400000;
    } else p.dueAt = e.at + 86400000;
  }
  if (!firstDay && previous.lastAttempt !== previous.lastCorrect && !e.hinted)
    p.dueAt = e.at + 86400000;
  p.lastCorrect = e.at;
  return { point: p, rewarded };
}
export function evolution(points: PointProgress[]): 0 | 1 | 2 | 3 | 4 {
  const learned = points.filter((p) => p.tier >= 1 && !p.needsRecheck);
  const days = new Set(learned.flatMap((p) => p.successfulDays));
  const types = new Set(
    learned.flatMap((p) => p.evidenceKeys.map((k) => k.split(":")[1])),
  );
  if (
    points.length > 0 &&
    learned.length === points.length &&
    points.every((p) => p.tier === 4) &&
    days.size >= 4 &&
    types.size >= 3
  )
    return 4;
  if (
    points.length > 0 &&
    learned.length === points.length &&
    points.every((p) => p.tier >= 3) &&
    days.size >= 3
  )
    return 3;
  if (learned.length >= 3 && types.size >= 2 && days.size >= 2) return 2;
  if (learned.length >= 2) return 1;
  return 0;
}
export interface AnswerInput {
  blanks?: string[];
  errorIndex?: number;
  matches?: Record<string, string>;
}
const norm = (s: string) => s.normalize("NFKC").replace(/\s/g, "").trim();
export function grade(q: Question, a: AnswerInput) {
  if (q.type === "match")
    return q.pairs!.every((pair) => a.matches?.[pair.id] === pair.id);
  if (q.type === "error" && a.errorIndex !== q.errorIndex) return false;
  return (
    q.acceptedAnswers!.every((acceptable, i) =>
      acceptable.some((answer) => norm(answer) === norm(a.blanks?.[i] ?? "")),
    ) && (a.blanks?.length ?? 0) === q.acceptedAnswers!.length
  );
}
export function eligibleQuestions(
  pack: ContentPack,
  mode: "demo" | "formal",
  chapters: string[],
) {
  return pack.questions.filter(
    (q) =>
      q.mode === mode &&
      chapters.includes(q.chapterId) &&
      (mode === "demo" ||
        ["reviewed", "user-authorized"].includes(q.reviewStatus)),
  );
}
export function makeQueue(
  pack: ContentPack,
  progress: Record<string, PointProgress>,
  mode: "demo" | "formal",
  chapters: string[],
  target: number,
  now: number,
): string[] {
  const pool = eligibleQuestions(pack, mode, chapters);
  const score = (q: Question) =>
    Math.max(
      ...q.knowledgePointIds.map((id) => {
        const p = progress[id];
        if (!p) return 35;
        if (p.dueAt <= now) return 100 + (p.needsRecheck ? 30 : 0);
        if (p.lastAttempt && p.lastCorrect !== p.lastAttempt) return 85;
        if (p.tier < 2) return 25;
        if (pack.knowledgePoints.find((k) => k.id === id)?.confusableIds.length)
          return 20;
        return 5;
      }),
    );
  const pointById = new Map(pack.knowledgePoints.map((k) => [k.id, k]));
  const articleIds = (q: Question) =>
    q.knowledgePointIds.map((id) => pointById.get(id)!.statuteId);
  const articleAttempts = new Map<string, number>();
  for (const k of pack.knowledgePoints)
    articleAttempts.set(
      k.statuteId,
      (articleAttempts.get(k.statuteId) ?? 0) + (progress[k.id]?.attempts ?? 0),
    );
  const exposure = (q: Question) =>
    Math.min(...articleIds(q).map((id) => articleAttempts.get(id) ?? 0));
  const knownFormat = (q: Question) =>
    q.knowledgePointIds.every((id) => progress[id]?.types.includes(q.type))
      ? 1
      : 0;
  const priority = { single: 4, error: 3, multi: 2, match: 1 };
  const remaining = [...pool].sort(
    (a, b) =>
      score(b) - score(a) ||
      exposure(a) - exposure(b) ||
      knownFormat(a) - knownFormat(b) ||
      priority[b.type] - priority[a.type] ||
      a.id.localeCompare(b.id),
  );
  const chosen: Question[] = [];
  while (remaining.length && chosen.length < target) {
    const recent = new Set(
      chosen.slice(-2).flatMap((q) => q.knowledgePointIds),
    );
    let index = remaining.findIndex((q) =>
      q.knowledgePointIds.every((id) => !recent.has(id)),
    );
    if (index < 0)
      index = remaining.findIndex((q) =>
        q.knowledgePointIds.every(
          (id) => !chosen.at(-1)?.knowledgePointIds.includes(id),
        ),
      );
    if (index < 0) break;
    const used = new Set(chosen.map((q) => q.type));
    const varied = remaining.findIndex(
      (q) =>
        q.knowledgePointIds.every((id) => !recent.has(id)) &&
        !used.has(q.type) &&
        score(q) >= score(remaining[index]) - 5,
    );
    if (varied >= 0) index = varied;
    const seenArticles = new Set(chosen.flatMap(articleIds));
    const isFresh = (q: Question) =>
      q.knowledgePointIds.every((id) => !progress[id] && !recent.has(id));
    let reservedNew = false;
    if (
      chosen.length % 2 === 1 &&
      remaining[index].knowledgePointIds.some((id) => !!progress[id])
    ) {
      let fresh = remaining.findIndex(
        (q) => isFresh(q) && articleIds(q).every((id) => !seenArticles.has(id)),
      );
      if (fresh < 0) fresh = remaining.findIndex(isFresh);
      if (fresh >= 0) {
        index = fresh;
        reservedNew = true;
      }
    }
    const lastArticles = new Set(
      chosen.at(-1) ? articleIds(chosen.at(-1)!) : [],
    );
    const alternative = remaining.findIndex(
      (q) =>
        articleIds(q).every((id) => !seenArticles.has(id)) &&
        q.knowledgePointIds.every((id) => !recent.has(id)) &&
        (!reservedNew || isFresh(q)) &&
        score(q) >= score(remaining[index]),
    );
    if (alternative >= 0) index = alternative;
    else {
      const different = remaining.findIndex(
        (q) =>
          articleIds(q).every((id) => !lastArticles.has(id)) &&
          q.knowledgePointIds.every((id) => !recent.has(id)) &&
          (!reservedNew || isFresh(q)) &&
          score(q) >= score(remaining[index]),
      );
      if (different >= 0) index = different;
    }
    if (!reservedNew && target >= 4 && chosen.length % 2 === 1 && varied >= 0)
      index = varied;
    chosen.push(remaining.splice(index, 1)[0]);
  }
  return chosen.map((q) => q.id);
}
export const tierNames = [
  "看過",
  "能辨識",
  "有提示可回憶",
  "無提示可回憶",
  "延遲仍能回憶",
];
