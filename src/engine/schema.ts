import { z } from "zod";
export const Review = z.enum([
  "draft",
  "pending",
  "reviewed",
  "user-authorized",
  "needs-fix",
  "update-pending",
]);
const Id = z.string().min(3).max(150);
const Source = z.object({
  url: z.string().url(),
  version: z.string().min(1),
  amendedAt: z.string().nullable(),
  checkedAt: z.string().nullable(),
  verification: z.string(),
  note: z.string().optional(),
});
const ReleaseApproval = z.union([
  z.object({
    basis: z.literal("explicit-user-instruction"),
    instruction: z.literal("繼續新增到345條"),
    sourceId: z.literal("source.user-provided.civil.through345.v1"),
  }),
  z.object({
    basis: z.literal("explicit-user-instruction"),
    instruction: z.literal("直接加入正式題庫"),
    sourceId: z.literal("source.user-provided.civil.phase2.v1"),
  }),
  z.object({
    basis: z.literal("explicit-user-instruction"),
    instruction: z.literal("開始逐條建立題目"),
    sourceId: z.literal("source.user-provided.civil.general.1-13.v1"),
  }),
  z.object({
    basis: z.literal("explicit-user-instruction"),
    instruction: z.literal("繼續 直接出完題目到250條"),
    sourceId: z.literal("source.user-provided.civil.through250.v1"),
  }),
]);
export const StatuteSchema = z.object({
  id: Id,
  lawId: Id,
  chapterId: Id,
  articleLabel: z.string(),
  number: z.number(),
  suffix: z.string().nullable(),
  title: z.string(),
  version: z.string(),
  legalStatus: z.string(),
  reviewStatus: Review,
  source: Source,
  releaseApproval: ReleaseApproval.optional(),
  nodes: z
    .array(
      z.object({
        id: Id,
        paragraph: z.number().nullable(),
        item: z.string().nullable(),
        subitem: z.string().nullable(),
        segment: z.string(),
        kind: z.literal("statute-transcription"),
        text: z.string().min(1),
      }),
    )
    .min(1),
  references: z.array(Id),
});
export const KnowledgeSchema = z.object({
  id: Id,
  statuteId: Id,
  nodeId: Id,
  chapterId: Id,
  title: z.string(),
  kind: z.enum(["teaching-summary", "practice", "theory", "disputed"]),
  summary: z.string(),
  reviewStatus: Review,
  confusableIds: z.array(Id),
});
export const QuestionSchema = z
  .object({
    id: Id,
    type: z.enum(["single", "multi", "match", "error"]),
    knowledgePointIds: z.array(Id).min(1),
    chapterId: Id,
    reviewStatus: Review,
    mode: z.enum(["demo", "formal"]),
    source: Source,
    releaseApproval: ReleaseApproval.optional(),
    prompt: z.string().min(1),
    explanation: z.string().min(1),
    version: z.string(),
    segments: z.array(z.string()).optional(),
    choices: z.array(z.string()).optional(),
    acceptedAnswers: z.array(z.array(z.string().min(1)).min(1)).optional(),
    tokens: z.array(z.string()).optional(),
    errorIndex: z.number().int().nonnegative().optional(),
    pairs: z
      .array(z.object({ id: Id, left: z.string(), right: z.string() }))
      .optional(),
    hint: z.string(),
    reviewer: z
      .object({ name: z.string().min(1), reviewedAt: z.string().datetime() })
      .optional(),
  })
  .superRefine((q, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (q.type === "match") {
      if (
        !q.pairs ||
        q.pairs.length < 2 ||
        new Set(q.pairs.map((p) => p.id)).size !== q.pairs.length ||
        new Set(q.pairs.map((p) => p.right)).size !== q.pairs.length
      )
        fail("配對需至少兩組、不重複且可區辨的答案");
    } else {
      if (!q.acceptedAnswers?.length || !q.choices?.length)
        fail("缺少正解或字庫");
      if (q.type === "error") {
        if (
          !q.tokens ||
          q.errorIndex === undefined ||
          q.errorIndex >= q.tokens.length ||
          q.acceptedAnswers?.length !== 1
        )
          fail("錯誤位置或修正答案不完整");
      } else if (
        !q.segments ||
        q.segments.length !== (q.acceptedAnswers?.length ?? 0) + 1
      )
        fail("挖空段落與答案數不符");
      for (const answer of q.acceptedAnswers ?? [])
        if (!answer.some((a) => q.choices?.includes(a)))
          fail("字庫不包含可接受的正解");
    }
    if (
      q.mode === "formal" &&
      !isUserAuthorized(q) &&
      (q.reviewStatus !== "reviewed" ||
        !q.reviewer ||
        !q.source.checkedAt ||
        q.source.verification !== "official-verified")
    )
      fail("正式題需要已審查、審查人與已查核官方來源");
  });
export const CatalogSchema = z.object({
  schemaVersion: z.literal(1),
  worldId: Id,
  subjects: z.array(
    z.object({
      id: Id,
      name: z.string(),
      multiStatute: z.boolean().optional(),
    }),
  ),
  laws: z.array(
    z.object({
      id: Id,
      subjectId: Id,
      name: z.string(),
      officialCode: z.string(),
    }),
  ),
  chapters: z.array(
    z.object({ id: Id, lawId: Id, name: z.string(), enabled: z.boolean() }),
  ),
  pendingScope: z.array(z.string()).optional(),
  expansionScope: z.array(z.string()).optional(),
});
export const PackSchema = z.object({
  catalog: CatalogSchema,
  schemaVersion: z.literal(1),
  id: Id,
  version: z.string(),
  statutes: z.array(StatuteSchema),
  knowledgePoints: z.array(KnowledgeSchema),
  questions: z.array(QuestionSchema),
});
export type Statute = z.infer<typeof StatuteSchema>;
export type KnowledgePoint = z.infer<typeof KnowledgeSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type ContentPack = z.infer<typeof PackSchema>;
export function isUserAuthorized(q: {
  reviewStatus: string;
  source: { verification: string };
  releaseApproval?: z.infer<typeof ReleaseApproval>;
}) {
  return (
    q.reviewStatus === "user-authorized" &&
    q.source.verification === "user-provided-unverified" &&
    !!q.releaseApproval
  );
}
export function validatePack(raw: unknown): ContentPack {
  const p = PackSchema.parse(raw);
  const all = [...p.statutes, ...p.knowledgePoints, ...p.questions];
  if (new Set(all.map((i) => i.id)).size !== all.length)
    throw Error("資料 ID 重複");
  const subjects = new Set(p.catalog.subjects.map((i) => i.id));
  const laws = new Set(p.catalog.laws.map((i) => i.id));
  const chapters = new Set(p.catalog.chapters.map((i) => i.id));
  if (
    subjects.size !== p.catalog.subjects.length ||
    laws.size !== p.catalog.laws.length ||
    chapters.size !== p.catalog.chapters.length
  )
    throw Error("分類 ID 重複");
  for (const law of p.catalog.laws)
    if (!subjects.has(law.subjectId)) throw Error("法規科目失聯");
  for (const chapter of p.catalog.chapters)
    if (!laws.has(chapter.lawId)) throw Error("章節法規失聯");
  for (const law of p.statutes)
    if (!laws.has(law.lawId) || !chapters.has(law.chapterId))
      throw Error("條文法規或章節失聯");
  const statutes = new Map(p.statutes.map((s) => [s.id, s]));
  const points = new Map(p.knowledgePoints.map((k) => [k.id, k]));
  const signatures = new Set<string>();
  const nodes = p.statutes.flatMap((s) => s.nodes.map((n) => n.id));
  if (new Set(nodes).size !== nodes.length) throw Error("法條節點 ID 重複");
  for (const k of p.knowledgePoints) {
    const law = statutes.get(k.statuteId);
    if (!law?.nodes.some((n) => n.id === k.nodeId))
      throw Error(`知識點來源失聯：${k.id}`);
    for (const id of k.confusableIds)
      if (!points.has(id)) throw Error(`混淆關聯失聯：${id}`);
  }
  for (const q of p.questions) {
    for (const id of q.knowledgePointIds) {
      const k = points.get(id);
      if (!k) throw Error(`題目知識點失聯：${q.id}`);
      const law = statutes.get(k.statuteId)!;
      if (
        q.mode === "formal" &&
        !(
          isUserAuthorized(q) &&
          isUserAuthorized(law) &&
          k.reviewStatus === "user-authorized"
        ) &&
        (law.reviewStatus !== "reviewed" ||
          k.reviewStatus !== "reviewed" ||
          law.source.verification !== "official-verified" ||
          law.legalStatus !== "effective")
      )
        throw Error("未審查法條或知識點不得正式出題");
    }
    const signature = JSON.stringify([
      q.type,
      [...q.knowledgePointIds].sort(),
      q.segments ?? q.tokens ?? q.pairs,
    ]);
    if (signatures.has(signature)) throw Error(`重複題目內容：${q.id}`);
    signatures.add(signature);
  }
  return p;
}
