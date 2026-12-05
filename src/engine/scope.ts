import { z } from "zod";
import raw from "../data/content-scope.json";
import type { ContentPack } from "./schema";
const ArticleSchema = z.object({
  id: z.string().min(3),
  statuteId: z.string().min(3),
  lawId: z.string().min(3),
  chapterId: z.string().min(3),
  articleNumber: z.number().int().positive(),
  articleSuffix: z.string().regex(/^\d+$/).nullable(),
  articleLabel: z.string().min(1),
  officialCode: z.string().min(1),
  officialArticleKey: z.string().regex(/^\d+(?:-\d+)?$/),
  sourceUrl: z.string().url(),
  scopeDecision: z.literal("approved-expansion-scope"),
  sourceState: z.literal("pending-source"),
  legalReviewState: z.literal("pending"),
});
export const ScopeSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.string(),
    scopeNote: z.string(),
    articles: z.array(ArticleSchema).min(1),
  })
  .superRefine((scope, ctx) => {
    const add = (message: string) => ctx.addIssue({ code: "custom", message });
    for (const key of ["id", "statuteId"] as const)
      if (
        new Set(scope.articles.map((a) => a[key])).size !==
        scope.articles.length
      )
        add(`範圍${key}重複`);
    for (const article of scope.articles) {
      const expected =
        String(article.articleNumber) +
        (article.articleSuffix ? `-${article.articleSuffix}` : "");
      const url = new URL(article.sourceUrl);
      if (article.officialArticleKey !== expected)
        add("條號與條之幾鍵值不一致");
      if (
        url.protocol !== "https:" ||
        url.hostname !== "law.moj.gov.tw" ||
        url.username ||
        url.password ||
        url.pathname !== "/LawClass/LawSingle.aspx" ||
        url.searchParams.get("pcode") !== article.officialCode ||
        url.searchParams.get("flno") !== expected
      )
        add("來源必須對應官方法規代碼與條號");
    }
  });
export type ScopeArticle = z.infer<typeof ArticleSchema>;
export const contentScope = ScopeSchema.parse(raw);
export function getScopeCoverage(pack: ContentPack) {
  return contentScope.articles.map((article) => {
    const statute = pack.statutes.find((s) => s.id === article.statuteId);
    const points = pack.knowledgePoints.filter(
      (k) => k.statuteId === article.statuteId,
    );
    const pointIds = new Set(points.map((k) => k.id));
    const questions = pack.questions.filter((q) =>
      q.knowledgePointIds.some((id) => pointIds.has(id)),
    );
    const formal = questions.filter(
      (q) => q.mode === "formal" && ["reviewed", "user-authorized"].includes(q.reviewStatus),
    );
    return {
      ...article,
      hasTranscription: !!statute,
      demoQuestionCount: questions.filter((q) => q.mode === "demo").length,
      formalQuestionCount: formal.length,
      sourceVerified:
        statute?.source.verification === "official-verified" &&
        !!statute.source.checkedAt,
      legalReviewed: statute?.reviewStatus === "reviewed",
    };
  });
}
/** Source capture is evidence of retrieval only. It never means legal review passed. */
export function checkOfficialResponse(
  article: ScopeArticle,
  response: { status: number; url: string; contentType: string; html: string },
) {
  const url = new URL(response.url),
    expected = new URL(article.sourceUrl);
  if (response.status !== 200) throw Error(`官方來源HTTP ${response.status}`);
  if (
    url.origin !== expected.origin ||
    url.pathname !== expected.pathname ||
    url.searchParams.get("pcode") !== article.officialCode ||
    url.searchParams.get("flno") !== article.officialArticleKey
  )
    throw Error("來源轉向或條號不符");
  if (!response.contentType.toLowerCase().includes("text/html"))
    throw Error("來源不是HTML法條頁");
  const text = response.html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ");
  if (/access denied|request blocked|captcha|人機驗證|存取遭拒/i.test(text))
    throw Error("收到驗證或拒絕頁，不是法條來源");
  const articlePattern = new RegExp(
    `第\\s*${article.articleNumber}\\s*${article.articleSuffix ? `(?:-|之)\\s*${article.articleSuffix}\\s*` : ""}條`,
  );
  if (!text.includes("全國法規資料庫") || !articlePattern.test(text))
    throw Error("來源缺少資料庫或指定條號標記");
  return {
    captureState: "captured-needs-legal-review" as const,
    officialVerified: false as const,
    legalReviewed: false as const,
  };
}
