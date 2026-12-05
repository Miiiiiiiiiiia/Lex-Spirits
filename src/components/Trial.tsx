import { useEffect, useState } from "react";
import {
  X,
  Sparkles,
  ArrowRight,
  Lightbulb,
  Check,
  BookOpen,
  Flag,
} from "lucide-react";
import type { GameState } from "../storage/game";
import type { AnswerInput } from "../engine/memory";
export const typeNames = {
  single: "法典修復",
  multi: "記憶結晶",
  match: "星圖連結",
  error: "幻影辨識",
};
export function Trial({
  state,
  onAnswer,
  onNext,
  onPause,
  onFinish,
  busy,
}: {
  state: GameState;
  onAnswer: (input: AnswerInput, hint: boolean) => Promise<void>;
  onNext: () => void;
  onPause: () => void;
  onFinish: () => void;
  busy: boolean;
}) {
  const session = state.session!;
  const q = state.content.questions.find(
    (q) => q.id === session.queue[session.index],
  )!;
  const answered = session.answers[session.index];
  const [blanks, setBlanks] = useState<string[]>([]),
    [hint, setHint] = useState(false),
    [errorIndex, setErrorIndex] = useState<number>(),
    [matches, setMatches] = useState<Record<string, string>>({}),
    [activePair, setActivePair] = useState(q.pairs?.[0]?.id ?? "");
  useEffect(() => {
    setBlanks([]);
    setHint(false);
    setErrorIndex(undefined);
    setMatches({});
    setActivePair(q.pairs?.[0]?.id ?? "");
  }, [q.id]);
  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = () =>
      document.documentElement.style.setProperty(
        "--app-height",
        `${viewport?.height ?? window.innerHeight}px`,
      );
    resize();
    viewport?.addEventListener("resize", resize);
    return () => viewport?.removeEventListener("resize", resize);
  }, []);
  const statute = state.content.statutes.find(
    (s) =>
      s.id ===
      state.content.knowledgePoints.find((k) => k.id === q.knowledgePointIds[0])
        ?.statuteId,
  );
  const lawName =
    state.content.catalog.laws.find((l) => l.id === statute?.lawId)?.name ??
    "法規";
  const values = answered?.input.blanks ?? blanks,
    selectedError = answered?.input.errorIndex ?? errorIndex,
    selectedMatches = answered?.input.matches ?? matches;
  const ready =
    q.type === "match"
      ? q.pairs!.every((p) => !!matches[p.id])
      : q.type === "error"
        ? errorIndex !== undefined && !!blanks[0]
        : q.acceptedAnswers!.every((_, i) => !!blanks[i]?.trim());
  const answerText =
    q.type === "match"
      ? q.pairs!.map((p) => `${p.left} → ${p.right}`).join("；")
      : q.acceptedAnswers!.map((a) => a.join("／")).join("、");
  const normalize = (value: string) =>
    value.normalize("NFKC").replace(/\s/g, "").trim();
  const blankCorrect = (index: number) =>
    q.acceptedAnswers?.[index]?.some(
      (answer) => normalize(answer) === normalize(values[index] ?? ""),
    );
  const resultClass = (correct: boolean | undefined) =>
    answered ? (correct ? "answer-right" : "answer-wrong") : "";
  const userAnswerText =
    q.type === "match"
      ? q
          .pairs!.map(
            (pair) =>
              `${pair.left} → ${q.pairs!.find((p) => p.id === selectedMatches[pair.id])?.right ?? "未配對"}`,
          )
          .join("；")
      : q.type === "error"
        ? `${q.tokens?.[selectedError ?? -1] ?? "未選片段"} → ${values[0] ?? "未填答"}`
        : values.join("、");
  function setBlank(index: number, value: string) {
    setBlanks((old) => {
      const n = [...old];
      n[index] = value;
      return n;
    });
  }
  return (
    <section className="trial-screen" aria-label="記憶試煉">
      <header className="trial-top">
        <button
          aria-label="暫停試煉並返回家園"
          onClick={onPause}
          className="icon-button"
        >
          <X size={20} />
        </button>
        <div>
          <span className="eyebrow">
            MEMORY TRIAL · {q.mode === "formal" ? "正式練習" : "示範"}
          </span>
          <strong>{typeNames[q.type]}</strong>
        </div>
        <span className="trial-count">
          {session.index + 1}
          <small> / {session.queue.length}</small>
        </span>
      </header>
      <div className="trial-track">
        <span
          style={{ width: `${(session.index / session.queue.length) * 100}%` }}
        />
      </div>
      <main className="trial-body">
        <div className="trial-ornament">
          <Sparkles size={22} />
        </div>
        <p className="eyebrow">
          {lawName}
          {statute?.articleLabel} ·{" "}
          {q.type === "multi" ? "有上下文提示的提取" : "辨識練習"}
        </p>
        <h1>{q.prompt}</h1>
        <p className="micro legal-small">
          使用者提供並指定發布・尚未獨立查核與專業法律審查
        </p>
        <div className="law-parchment">
          {q.type === "single" && (
            <p className="law-text">
              {q.segments![0]}
              <span className={`blank-seal ${resultClass(blankCorrect(0))}`}>
                {values[0] || "？"}
              </span>
              {q.segments![1]}
            </p>
          )}
          {q.type === "multi" && (
            <p className="law-text">
              {q.segments!.map((segment, i) => (
                <span key={i}>
                  {segment}
                  {i < q.acceptedAnswers!.length && (
                    <input
                      aria-label={`第${i + 1}個空格`}
                      className={resultClass(blankCorrect(i))}
                      aria-invalid={answered ? !blankCorrect(i) : undefined}
                      value={values[i] ?? ""}
                      disabled={!!answered}
                      placeholder={`空格 ${i + 1}`}
                      autoComplete="off"
                      onChange={(e) => setBlank(i, e.target.value)}
                      maxLength={40}
                    />
                  )}
                </span>
              ))}
            </p>
          )}
          {q.type === "error" && (
            <p className="law-text error-text">
              {q.tokens!.map((token, i) => (
                <button
                  key={i}
                  disabled={!!answered}
                  onClick={() => setErrorIndex(i)}
                  className={
                    selectedError === i
                      ? `chosen-token ${resultClass(i === q.errorIndex)}`
                      : ""
                  }
                  aria-pressed={selectedError === i}
                >
                  {token}
                </button>
              ))}
            </p>
          )}
          {q.type === "match" && (
            <>
              <div className="pair-instructions">
                <strong>點選配對，不需要拖曳</strong>
                <p>
                  ① 點左邊卡片 → ②
                  點右邊對應內容。全部配好後，按下方「修復法則」。改配時，再點左邊卡片重新選擇。
                </p>
                <p role="status">
                  已配對 {Object.keys(selectedMatches).length}／
                  {q.pairs!.length}
                  {!answered &&
                    ` · 目前選擇：${q.pairs!.find((p) => p.id === activePair)?.left ?? "請點左側卡片"}`}
                </p>
              </div>
              <div className="pair-grid">
                <div>
                  {q.pairs!.map((pair) => (
                    <button
                      key={pair.id}
                      disabled={!!answered}
                      className={`${!answered && activePair === pair.id ? "pair-active" : ""} ${resultClass(selectedMatches[pair.id] === pair.id)}`}
                      aria-pressed={!answered && activePair === pair.id}
                      onClick={() => setActivePair(pair.id)}
                    >
                      {pair.left}
                      <small>
                        {answered &&
                          (selectedMatches[pair.id] === pair.id
                            ? "✓ 配對正確："
                            : "✕ 配對錯誤：")}
                        {selectedMatches[pair.id]
                          ? q.pairs!.find(
                              (p) => p.id === selectedMatches[pair.id],
                            )?.right
                          : "點選後連結右側碎片"}
                      </small>
                    </button>
                  ))}
                </div>
                <div>
                  {[...q.pairs!].reverse().map((pair) => (
                    <button
                      key={pair.id}
                      disabled={!!answered}
                      className={`${Object.values(selectedMatches).includes(pair.id) ? "pair-assigned" : ""} ${resultClass(selectedMatches[pair.id] === pair.id)}`}
                      onClick={() => {
                        const nextMatches = { ...matches };
                        for (const key of Object.keys(nextMatches))
                          if (nextMatches[key] === pair.id)
                            delete nextMatches[key];
                        nextMatches[activePair] = pair.id;
                        setMatches(nextMatches);
                        const next = q.pairs!.find((p) => !nextMatches[p.id]);
                        if (next) setActivePair(next.id);
                      }}
                    >
                      {pair.right}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        {(q.type === "single" ||
          (q.type === "error" && selectedError !== undefined) ||
          (q.type === "multi" && hint)) &&
          !answered && (
            <div className="word-bank">
              {q.choices!.map((word) => (
                <button
                  key={word}
                  className={values.includes(word) ? "word-selected" : ""}
                  onClick={() => {
                    const slot =
                      q.type === "multi"
                        ? Math.max(
                            0,
                            q.acceptedAnswers!.findIndex((_, i) => !blanks[i]),
                          )
                        : 0;
                    setBlank(slot, word);
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
          )}
        {!answered && (
          <button
            className="hint-button"
            onClick={() => setHint(true)}
            disabled={hint}
          >
            <Lightbulb size={14} />
            {hint
              ? q.hint
              : q.type === "multi"
                ? "需要一點提示或字庫"
                : "查看提示"}
            {hint && <small>本題記為提示作答</small>}
          </button>
        )}
        {answered && (
          <section
            className={`answer-feedback ${answered.correct ? "correct" : "repair"}`}
            role="status"
          >
            <strong>
              {answered.correct ? (
                <>
                  <Check size={18} />
                  答對了 · 記憶之光，已經接上。
                </>
              ) : (
                <>
                  <Flag size={18} />
                  答錯了 · 請核對下方正解。
                </>
              )}
            </strong>
            <p
              className={
                answered.correct ? "your-answer-right" : "your-answer-wrong"
              }
            >
              你的答案：{userAnswerText}
            </p>
            <p className="correct-answer">正解：{answerText}</p>
            <p>{q.explanation}</p>
            <a href={q.source.url} target="_blank" rel="noreferrer">
              <BookOpen size={12} />
              官方來源入口（本版未完成查核）
            </a>
            <small>
              {answered.xp
                ? `+${answered.xp} 精靈經驗 · +${answered.crystals} 記憶結晶`
                : answered.hinted
                  ? "提示已記錄；不增加進化證據與資源。"
                  : !answered.correct
                    ? "本題答錯，不增加精靈經驗與記憶結晶。"
                    : "本次已記錄；同日同知識點不重複發放資源。"}
            </small>
          </section>
        )}
      </main>
      <footer className="trial-actions">
        <button
          className="gold-button"
          disabled={busy || (!answered && !ready)}
          onClick={() =>
            answered
              ? onNext()
              : void onAnswer({ blanks, errorIndex, matches }, hint)
          }
        >
          {busy
            ? "正在保存…"
            : answered
              ? session.index === session.queue.length - 1
                ? "收下這次的星光"
                : "下一道法則"
              : "修復法則"}
          <ArrowRight size={18} />
        </button>
        <button className="quiet-button" onClick={onFinish} disabled={busy}>
          現在收尾 · 已完成作答都會保留
        </button>
      </footer>
    </section>
  );
}
