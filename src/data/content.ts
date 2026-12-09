import through345 from "./through-345-content.json";
import through250 from "./through-250-content.json";
import general from "./general-1-13-content.json";
import released from "./released-content.json";
import catalog from "./catalog.json";
import statutes from "./statutes.json";
import knowledgePoints from "./knowledge-points.json";
import questions from "./questions.json";
import { validatePack, type ContentPack } from "../engine/schema";
export const demoPack = validatePack({
  schemaVersion: 1,
  id: "pack.tw.civil.tort.demo",
  version: "0.1.0",
  catalog,
  statutes,
  knowledgePoints,
  questions,
});
export const bundledPack = validatePack({
  ...demoPack,
  id: "pack.tw.civil.release",
  version: "0.5.0",
  catalog: {
    ...catalog,
    chapters: catalog.chapters.map((c) => ({
      ...c,
      enabled:
        c.enabled ||
        c.id === "tw.civil.damages" ||
        c.id === "tw.civil.general" ||
        through250.statutes.some((s) => s.chapterId === c.id) ||
        through345.statutes.some((s) => s.chapterId === c.id),
    })),
  },
  statutes: [
    ...released.statutes,
    ...general.statutes,
    ...through250.statutes,
    ...through345.statutes,
  ].map((s) => ({
    ...s,
    nodes: [
      ...s.nodes,
      ...(demoPack.statutes.find((d) => d.id === s.id)?.nodes ?? []),
    ],
  })),
  knowledgePoints: [
    ...demoPack.knowledgePoints.map((k) => ({
      ...k,
      reviewStatus: "user-authorized",
    })),
    ...released.knowledgePoints,
    ...general.knowledgePoints,
    ...through250.knowledgePoints,
    ...through345.knowledgePoints,
  ],
  questions: [
    ...demoPack.questions.map((q) => ({
      ...q,
      mode: "formal",
      reviewStatus: "user-authorized",
      source: released.statutes[0].source,
      releaseApproval: released.statutes[0].releaseApproval,
    })),
    ...released.questions,
    ...general.questions,
    ...through250.questions,
    ...through345.questions,
  ],
});
export function mergePack(
  current: ContentPack,
  incoming: ContentPack,
): ContentPack {
  const merge = <T extends { id: string }>(a: T[], b: T[]) => [
    ...new Map([...a, ...b].map((item) => [item.id, item])).values(),
  ];
  return validatePack({
    ...current,
    version: incoming.version,
    catalog: {
      ...current.catalog,
      subjects: merge(current.catalog.subjects, incoming.catalog.subjects),
      laws: merge(current.catalog.laws, incoming.catalog.laws),
      chapters: merge(current.catalog.chapters, incoming.catalog.chapters),
    },
    statutes: merge(current.statutes, incoming.statutes),
    knowledgePoints: merge(current.knowledgePoints, incoming.knowledgePoints),
    questions: merge(current.questions, incoming.questions),
  });
}
