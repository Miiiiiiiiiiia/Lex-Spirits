import raw from "../data/civil-hierarchy.json";
import type { ContentPack } from "./schema";
export const civilHierarchy = raw.nodes;
export function playableStatutes(pack: ContentPack) {
  const points = new Set(
    pack.questions
      .filter((q) => q.mode === "formal")
      .flatMap((q) => q.knowledgePointIds),
  );
  const ids = new Set(
    pack.knowledgePoints
      .filter((k) => points.has(k.id))
      .map((k) => k.statuteId),
  );
  return pack.statutes
    .filter((s) => ids.has(s.id))
    .sort(
      (a, b) =>
        a.number - b.number || Number(a.suffix ?? 0) - Number(b.suffix ?? 0),
    );
}
export function hierarchyStatutes(pack: ContentPack, nodeId: string) {
  const node = civilHierarchy.find((n) => n.id === nodeId);
  return node
    ? playableStatutes(pack).filter(
        (s) =>
          s.lawId === "tw.civil.code" &&
          s.number >= node.start &&
          s.number <= node.end,
      )
    : [];
}
export function statutePath(pack: ContentPack, id: string) {
  const statute = pack.statutes.find((s) => s.id === id);
  if (!statute) return "";
  const branches = civilHierarchy.filter(
    (n) =>
      n.id !== "subject.civil" &&
      statute.number >= n.start &&
      statute.number <= n.end,
  );
  const leaf = branches.at(-1);
  const path: string[] = [];
  let current = leaf;
  while (current) {
    path.unshift(current.label);
    current = civilHierarchy.find((n) => n.id === current!.parentId);
  }
  return [...path, statute.articleLabel].join(" → ");
}
