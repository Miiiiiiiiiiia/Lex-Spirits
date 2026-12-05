import catalog from "./catalog.json";
import statutes from "./statutes.json";
import knowledgePoints from "./knowledge-points.json";
import questions from "./questions.json";
import { validatePack, type ContentPack } from "../engine/schema";
export const bundledPack = validatePack({
  schemaVersion: 1,
  id: "pack.tw.civil.tort.demo",
  version: "0.1.0",
  catalog,
  statutes,
  knowledgePoints,
  questions,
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
