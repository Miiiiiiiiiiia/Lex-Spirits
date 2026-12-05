import { ExternalLink, BookOpen, Clock3 } from "lucide-react";
import type { ContentPack } from "../engine/schema";
import { getScopeCoverage } from "../engine/scope";
export function ScopeCoverage({ content }: { content: ContentPack }) {
  const rows = getScopeCoverage(content);
  const playable = rows.filter(
    (row) => row.demoQuestionCount + row.formalQuestionCount > 0,
  ).length;
  const reviewed = rows.filter(
    (row) =>
      row.sourceVerified && row.legalReviewed && row.formalQuestionCount > 0,
  ).length;
  return (
    <section className="scope-coverage" aria-labelledby="scope-title">
      <div className="eyebrow">
        <BookOpen size={13} />
        PHASE II · CONTENT FOUNDATION
      </div>
      <h3 id="scope-title">本批擴充的法則範圍</h3>
      <p className="micro">
        本批將逐步補齊§184～§198、§213～§218之1，共{rows.length}
        條。下面是內容上架狀態，不代表你的熟練度，也不會直接增加精靈經驗。
      </p>
      <dl className="coverage-counts">
        <div>
          <dt>已確認範圍</dt>
          <dd>
            {rows.length}
            <small>條</small>
          </dd>
        </div>
        <div>
          <dt>遊戲可練</dt>
          <dd>
            {playable}
            <small>條（含示範）</small>
          </dd>
        </div>
        <div>
          <dt>正式題庫已就緒</dt>
          <dd>
            {reviewed}
            <small>條</small>
          </dd>
        </div>
      </dl>
      <p className="notice">
        其餘條文的正文與題目，需取得官方來源並完成審查後才會加入。現在不會用猜測的條文填滿題庫。
      </p>
      {[...new Set(rows.map((row) => row.chapterId))].map((chapter) => (
        <details key={chapter} className="scope-chapter">
          <summary>
            {content.catalog.chapters.find((c) => c.id === chapter)?.name ??
              chapter}
            <span>
              {rows.filter((row) => row.chapterId === chapter).length}
              條・查看來源
            </span>
          </summary>
          <ul>
            {rows
              .filter((row) => row.chapterId === chapter)
              .map((row) => (
                <li key={row.id}>
                  <div>
                    <strong>民法{row.articleLabel}</strong>
                    <small>
                      {row.formalQuestionCount > 0 &&
                      row.sourceVerified &&
                      row.legalReviewed
                        ? `${row.formalQuestionCount}道正式題`
                        : row.demoQuestionCount > 0
                          ? `${row.demoQuestionCount}道示範題・尚待查核審查`
                          : "來源與題庫待完成"}
                    </small>
                  </div>
                  <a
                    href={row.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`開啟民法${row.articleLabel}官方來源（尚未查核）`}
                  >
                    <ExternalLink size={15} />
                  </a>
                </li>
              ))}
          </ul>
        </details>
      ))}
      <p className="micro scope-footnote">
        <Clock3 size={12} />
        來源連結不代表已查核；可用題庫與正式熟練度仍受審查門檻控制。
      </p>
    </section>
  );
}
