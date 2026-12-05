import coverage from "../data/through-250-coverage.json";
import {
  civilHierarchy,
  hierarchyStatutes,
  playableStatutes,
  statutePath,
} from "../engine/hierarchy";
import type { ContentPack } from "../engine/schema";
export function PracticeScope({
  chapters,
  content,
  statuteIds,
  onChange,
  disabled = false,
  name,
}: {
  chapters: string[];
  content: ContentPack;
  statuteIds?: string[];
  onChange: (chapters: string[], statuteIds?: string[]) => void;
  disabled?: boolean;
  name: string;
}) {
  const pointStatutes = new Map(
    content.knowledgePoints.map((k) => [k.id, k.statuteId]),
  );
  const questionCounts = new Map<string, number>();
  for (const q of content.questions.filter((q) => q.mode === "formal"))
    for (const id of new Set(
      q.knowledgePointIds.map((k) => pointStatutes.get(k)!),
    ))
      questionCounts.set(id, (questionCounts.get(id) ?? 0) + 1);
  const playable = playableStatutes(content);
  const options = content.catalog.chapters
    .filter(
      (c) =>
        ["tw.civil.general", "tw.civil.tort", "tw.civil.damages"].includes(
          c.id,
        ) && playable.some((s) => s.chapterId === c.id),
    )
    .map((c) => {
      const rows = playable.filter((s) => s.chapterId === c.id);
      return {
        id: c.id,
        label: `${c.name} · §${rows[0].number}～§${rows.at(-1)!.number}${rows.at(-1)!.suffix ? "之" + rows.at(-1)!.suffix : ""}`,
        chapters: [c.id],
      };
    });
  options.push({
    id: "all",
    label: "全部已建立範圍",
    chapters: [...new Set(playable.map((s) => s.chapterId))],
  });
  const selected = playable.filter(
    (s) =>
      chapters.includes(s.chapterId) &&
      (!statuteIds || statuteIds.includes(s.id)),
  );
  const choose = (ids: string[]) => {
    const rows = playable.filter((s) => ids.includes(s.id));
    onChange([...new Set(rows.map((s) => s.chapterId))], ids);
  };
  function branch(nodeId: string): React.ReactNode {
    const node = civilHierarchy.find((n) => n.id === nodeId)!;
    const rows = hierarchyStatutes(content, node.id);
    const children = civilHierarchy.filter((n) => n.parentId === node.id);
    const active =
      rows.length > 0 &&
      rows.length === selected.length &&
      rows.every((s) => selected.some((a) => a.id === s.id));
    return (
      <details key={node.id} className="scope-tree-node">
        <summary>
          {node.label}
          <span> · 可練{rows.length}條</span>
        </summary>
        <div className="scope-tree-body">
          {rows.length > 0 ? (
            <button
              type="button"
              className="outline-button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => choose(rows.map((s) => s.id))}
            >
              練習{node.label}目前全部{rows.length}條
            </button>
          ) : (
            <p className="micro">本編題庫尚待建立，暫無可練題目。</p>
          )}
          {children.map((child) => branch(child.id))}
          {!children.length &&
            rows.map((s) => (
              <button
                key={s.id}
                type="button"
                className="scope-article-button"
                disabled={disabled}
                aria-pressed={selected.length === 1 && selected[0].id === s.id}
                onClick={() => choose([s.id])}
              >
                {s.articleLabel} · {questionCounts.get(s.id) ?? 0}題
              </button>
            ))}
        </div>
      </details>
    );
  }
  return (
    <fieldset className="practice-scope">
      <legend>練習範圍</legend>
      <p className="micro">
        選一個範圍，立即套用下一次出題。切換時已作答紀錄會保留，尚未完成的題單將重新安排。
      </p>
      <div className="practice-selection" role="status" aria-live="polite">
        <strong>本次練習範圍 · {selected.length}條</strong>
        <p>
          {selected.length === 1
            ? statutePath(content, selected[0].id)
            : selected.map((s) => s.articleLabel).join("、") || "尚未選擇"}
        </p>
      </div>
      <p className="micro">快速選擇</p>
      {options.map((option) => (
        <label className="setting-row" key={option.id}>
          <span>{option.label}</span>
          <input
            type="radio"
            name={name}
            checked={
              !statuteIds &&
              option.chapters.length === chapters.length &&
              option.chapters.every((id) => chapters.includes(id))
            }
            disabled={disabled}
            onChange={() => onChange(option.chapters)}
          />
        </label>
      ))}
      <h3>按法規層級選擇</h3>
      <p className="micro">
        科目 → 法規 → 編 → 章 → 節／款 →
        法條。整部民法五編已列入擴充範圍；目前可練{playable.length}
        條，其餘題庫逐步建立。
      </p>
      <p className="micro">
        第1～{coverage.requestedThrough}
        條逐條基礎題已建立（含增訂條文），不代表所有項款已測驗。第219、228條依提供文字標示刪除；第166條之1依提供標頭尚未生效，不列入現行練習。
      </p>
      {civilHierarchy
        .filter((n) => n.parentId === null)
        .map((n) => branch(n.id))}
    </fieldset>
  );
}
