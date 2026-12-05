import { InstallGuide } from "./components/InstallGuide";
import { GrowthPanel } from "./components/GrowthPanel";
import {
  companionLevel,
  companionGrowth,
  companionRules,
} from "./engine/companion";
import { PracticeScope } from "./components/PracticeScope";
import { ScopeCoverage } from "./components/ScopeCoverage";
import { useCallback, useEffect, useState } from "react";
import {
  Home,
  Swords,
  Compass,
  BookOpen,
  Sparkles,
  Settings2,
  ArrowRight,
  ChevronRight,
  Diamond,
  Clock3,
  Leaf,
  Lock,
  Shield,
  CloudOff,
  Check,
  Star,
  Download,
} from "lucide-react";
import {
  loadGame,
  transactGame,
  startSession,
  setPracticeChapters,
  submitAnswer,
  advanceSession,
  finishSession,
  purchaseDecoration,
  equipDecoration,
  initialState,
  readBackup,
  importContent,
  type GameState,
  type Session,
} from "./storage/game";
import { type AnswerInput, tierNames, freshPoint } from "./engine/memory";
import { Trial, typeNames } from "./components/Trial";
import { Spirit, asset, stageNames } from "./components/Spirit";
import { Dialog } from "./components/Dialog";
import { Settings } from "./components/Settings";
import islands from "./data/islands.json";
import spirits from "./data/spirits.json";
type Tab = "home" | "trials" | "islands" | "codex" | "summon";
const nav = [
  { id: "home", name: "家園", icon: Home },
  { id: "trials", name: "試煉", icon: Swords },
  { id: "islands", name: "群島", icon: Compass },
  { id: "codex", name: "圖鑑", icon: BookOpen },
  { id: "summon", name: "獎勵", icon: Sparkles },
] as const;
function soundFeedback(enabled: boolean, correct: boolean) {
  if (!enabled) return;
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = correct ? 660 : 280;
    gain.gain.setValueAtTime(0.035, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.2);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.2);
    oscillator.onended = () => void context.close();
  } catch {
    /* Audio is optional and never blocks saving. */
  }
}
export default function App() {
  const [state, setState] = useState<GameState | null>(null),
    [tab, setTab] = useState<Tab>("home"),
    [playing, setPlaying] = useState(false),
    [modal, setModal] = useState<
      "settings" | "spirit" | "library" | "install" | null
    >(null),
    [result, setResult] = useState<Session | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [install, setInstall] = useState<Event | null>(null),
    [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => {
    void loadGame()
      .then(setState)
      .catch(() =>
        setError(
          "無法開啟本機存檔。請確認不是禁止儲存的瀏覽模式，再按重新載入。",
        ),
      );
    const refresh = () => {
      setOnline(navigator.onLine);
      if (document.visibilityState === "visible")
        void loadGame()
          .then(setState)
          .catch(() => setError("恢復存檔失敗，請先保留目前頁面。"));
    };
    const capture = (e: Event) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("beforeinstallprompt", capture);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("beforeinstallprompt", capture);
    };
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((r) => {
        if (r.waiting) setUpdate(r);
        r.addEventListener("updatefound", () => {
          r.installing?.addEventListener("statechange", () => {
            if (r.waiting && navigator.serviceWorker.controller) setUpdate(r);
          });
        });
      })
      .catch(() => setToast("離線快取尚未啟用，請在 HTTPS 或本機預覽重試。"));
  }, []);
  useEffect(() => {
    if (!state) return;
    document.documentElement.dataset.motion = state.settings.reducedMotion
      ? "reduced"
      : "full";
  }, [state?.settings.reducedMotion]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const closeModal = useCallback(() => setModal(null), []);
  const change = useCallback(async (fn: (s: GameState) => GameState) => {
    setBusy(true);
    setError("");
    try {
      const next = await transactGame(fn);
      setState(next);
      return next;
    } catch (e) {
      setError(`未能儲存：${e instanceof Error ? e.message : "請再試一次"}`);
      throw e;
    } finally {
      setBusy(false);
    }
  }, []);
  async function begin(duration: 30 | 60 | 180) {
    try {
      await change((s) => startSession(s, duration));
      setResult(null);
      setPlaying(true);
    } catch {
      /* The visible error explains the failure. */
    }
  }
  async function answer(input: AnswerInput, hint: boolean) {
    try {
      const next = await change((s) => submitAnswer(s, input, hint));
      const a = next.session?.answers.at(-1);
      soundFeedback(next.settings.sound, a?.correct ?? false);
      if (next.settings.vibration && "vibrate" in navigator)
        navigator.vibrate(a?.correct ? 20 : [15, 35, 15]);
    } catch {
      /* Remain on this question until persisted. */
    }
  }
  async function advance() {
    try {
      const next = await change(advanceSession);
      if (!next.session) {
        setResult(next.lastSession);
        setPlaying(false);
      }
    } catch {}
  }
  async function finish() {
    try {
      const next = await change(finishSession);
      setPlaying(false);
      setResult(next.lastSession);
    } catch {}
  }
  if (!state)
    return (
      <div className="boot-screen">
        <img src={asset("home")} alt="月光下的金繼之庭" />
        <div>
          <p className="eyebrow">LEX SPIRITS</p>
          <h1>
            法則精靈<span>法典群島</span>
          </h1>
          <p>{error || "正在喚醒這座島的記憶…"}</p>
          {error && (
            <button className="gold-button" onClick={() => location.reload()}>
              重新載入
            </button>
          )}
        </div>
      </div>
    );
  const main =
    spirits.find((s) => s.id === state.companionId) ??
    spirits.find((s) => s.available)!;
  const points = state.content.knowledgePoints.filter((k) =>
    new Set<string>(main.knowledgePointIds).has(k.id),
  );
  const growth = companionGrowth(state.xp, state.stage);
  const equipped = companionRules.decorations.find(
    (d) => d.id === state.equippedDecoration,
  );
  const due = state.content.knowledgePoints.filter(
    (k) =>
      state.progress.formal[k.id] &&
      state.progress.formal[k.id].dueAt <= Date.now(),
  ).length;
  return (
    <div className="game-shell">
      <header className="game-header">
        <button
          className="wordmark"
          onClick={() => setTab("home")}
          aria-label="Lex Spirits 返回家園"
        >
          <span className="logo-glyph">
            <Shield size={20} />
          </span>
          <span>
            法則精靈<small>LEX SPIRITS</small>
          </span>
        </button>
        <div className="header-right">
          <span className="currency">
            <img src={asset("crystal-thumb")} alt="" />
            {state.crystals}
          </span>
          <button
            className="icon-button"
            aria-label="加入手機主畫面"
            onClick={() => setModal("install")}
          >
            <Download size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="開啟設定與備份"
            onClick={() => setModal("settings")}
          >
            <Settings2 size={20} />
          </button>
        </div>
      </header>
      <div className="demo-ribbon">
        <span className="tiny-star" />
        民法正式練習 · 使用者提供，未獨立查核
        {!online && (
          <span className="offline-label">
            <CloudOff size={12} />
            離線遊玩
          </span>
        )}
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button onClick={() => setError("")} aria-label="關閉錯誤訊息">
            ×
          </button>
        </div>
      )}
      {update && (
        <button
          className="update-banner"
          onClick={() => {
            update.waiting?.postMessage({ type: "SKIP_WAITING" });
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              () => location.reload(),
              { once: true },
            );
          }}
        >
          新版本已就緒 · 本機進度已保存，點此更新
        </button>
      )}
      <main className={`game-main tab-${tab}`}>
        {tab === "home" && (
          <div className="home-layout">
            <section className="home-scene" aria-label="金繼之庭精靈家園">
              <img
                className="scene-art"
                src={asset("home")}
                alt="月光照耀的浮空森林、法典圖書館與金繼石台"
                fetchPriority="high"
              />
              <div className="scene-shade" />
              <div className="scene-title">
                <span className="eyebrow">
                  <Leaf size={12} />
                  CHAPTER I · 金繼之庭
                </span>
                <h1>
                  每一次回憶，
                  <br />
                  都讓世界亮一點。
                </h1>
                <p>
                  不必一次記住所有。
                  <br />
                  今天，先接回一小片星光。
                </p>
              </div>
              <div className="fireflies" aria-hidden="true">
                {Array.from({ length: 9 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      left: `${12 + i * 9}%`,
                      top: `${38 + (i % 3) * 15}%`,
                      animationDelay: `${i * 0.7}s`,
                    }}
                  />
                ))}
              </div>
              <button
                className="companion"
                aria-label="查看拾珞與進化條件"
                onClick={() => setModal("spirit")}
              >
                <Spirit stage={state.stage} />
                <span className="companion-shadow" />
              </button>
              {equipped && (
                <img
                  className="home-decoration"
                  src={asset(equipped.asset)}
                  alt={`家園裝飾：${equipped.name}`}
                />
              )}
              <div className="scene-caption">
                <span className="scene-location">
                  <Compass size={13} />
                  拾珞的金繼家園
                </span>
                <span className="scene-version">
                  A LITTLE LIGHT, A LITTLE CLOSER
                </span>
              </div>
            </section>
            <section className="home-content">
              <div className="companion-note">
                <span className="note-symbol">
                  <Leaf size={19} />
                </span>
                <div>
                  <span className="eyebrow">YOUR LITTLE GUARDIAN</span>
                  <h2>
                    {state.stage === 0
                      ? "有一位小小守護者，正在等你。"
                      : "拾珞，正記得與你同行的每一步。"}
                  </h2>
                  <p className="companion-level-tag">
                    Lv.{growth.level} · {stageNames[state.stage]} · {state.xp}{" "}
                    陪伴經驗
                  </p>
                </div>
              </div>
              <div className="quick-trial">
                <div className="section-kicker">
                  <span>
                    <Swords size={15} />
                    拾起一片記憶
                  </span>
                  <small>隨時開始，也能隨時離開</small>
                </div>
                <button
                  className="gold-button primary-start"
                  disabled={busy}
                  onClick={() => void begin(30)}
                >
                  <span className="button-star">
                    <Sparkles size={24} />
                  </span>
                  <span>
                    <strong>
                      {state.session ? "繼續未完成的試煉" : "開始正式試煉"}
                    </strong>
                    <small>
                      {state.session
                        ? "已完成的作答都在這裡"
                        : "約 30 秒 · 2 道法則 · 不必有壓力"}
                    </small>
                  </span>
                  <ArrowRight size={20} />
                </button>
                <div className="duration-row">
                  <button disabled={busy} onClick={() => void begin(60)}>
                    <Clock3 size={14} />
                    <strong>1 分鐘</strong>
                    <small>約 4 題</small>
                  </button>
                  <button disabled={busy} onClick={() => void begin(180)}>
                    <Clock3 size={14} />
                    <strong>3 分鐘</strong>
                    <small>最多 8 題</small>
                  </button>
                </div>
                <p className="gentle-line">
                  沒有體力限制，沒有連續登入的壓力。
                </p>
              </div>
              <GrowthPanel xp={state.xp} stage={state.stage} />
              <button
                className="memory-letter"
                onClick={() => setModal("spirit")}
              >
                <div className="letter-art">
                  <Spirit stage={Math.max(1, state.stage)} thumbnail />
                </div>
                <div>
                  <span className="eyebrow">A LETTER FROM SHURO</span>
                  <h3>
                    {state.stage === 0
                      ? "「我會在法則的另一端，等你。」"
                      : "「每一道金紋，都記得你的努力。」"}
                  </h3>
                  <span>
                    {growth.next
                      ? `再${growth.nextStageXp}經驗 → ${growth.next.name}`
                      : `Lv.${growth.level} · 完全體仍持續成長`}
                  </span>
                </div>
                <ChevronRight size={17} />
              </button>
              <div className="home-footnote">
                <span>
                  <span className="status-dot" />
                  {due
                    ? `${due} 個知識點等你溫習`
                    : "今晚的風很溫柔，照自己的步調走吧。"}
                </span>
                <button onClick={() => setModal("library")}>
                  翻開法典 <BookOpen size={12} />
                </button>
              </div>
            </section>
          </div>
        )}
        {tab === "trials" && (
          <section className="page-content">
            <PageHeading
              eyebrow="THE MEMORY SANCTUARY"
              title="記憶試煉"
              text="不是考驗你有沒有努力，而是幫記憶找到回家的路。"
            />
            <section className="chapter-picker" aria-label="練習章節">
              <h2>選擇練習章節</h2>
              <PracticeScope
                name="trial-scope"
                content={state.content}
                statuteIds={state.settings.enabledStatuteIds}
                chapters={state.settings.enabledChapters}
                disabled={busy}
                onChange={(chapters, statuteIds) => {
                  const previous = state;
                  setState(setPracticeChapters(state, chapters, statuteIds));
                  void change((s) =>
                    setPracticeChapters(s, chapters, statuteIds),
                  ).catch(() => setState(previous));
                }}
              />
            </section>
            <div className="trial-invite">
              <img src={asset("crystal")} alt="記憶結晶" />
              <span className="eyebrow">ONE SMALL ADVENTURE</span>
              <h2>今天，留一點時間給自己。</h2>
              <p>
                {due
                  ? `${due} 個知識點已到期，出題時會優先照顧它們。`
                  : "到期、近期錯題與較不熟悉的法則，會優先出現。"}
              </p>
              {[30, 60, 180].map((time, i) => (
                <button
                  className={i === 0 ? "gold-button" : "outline-button"}
                  key={time}
                  onClick={() => void begin(time as 30 | 60 | 180)}
                  disabled={busy}
                >
                  <Clock3 size={16} />
                  {time === 30
                    ? "30 秒"
                    : time === 60
                      ? "1 分鐘"
                      : "3 分鐘"} ·{" "}
                  {i === 0 ? "2 題" : i === 1 ? "4 題" : "最多 8 題"}
                  <ArrowRight size={17} />
                </button>
              ))}
            </div>
            <div className="mode-list">
              {Object.entries(typeNames).map(([id, name], i) => (
                <div key={id}>
                  <span>0{i + 1}</span>
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {
                        [
                          "找回一個具有法律意義的關鍵字",
                          "用上下文補齊多個記憶缺口",
                          "將法條片段與制度位置連起來",
                          "辨識被悄悄改動的法律用語",
                        ][i]
                      }
                    </small>
                  </div>
                  <Check size={15} />
                </div>
              ))}
            </div>
            <p className="notice">
              正式題庫已開放{state.content.statutes.length}條、
              {
                state.content.questions.filter((q) => q.mode === "formal")
                  .length
              }
              題。來源為使用者提供並指定發布，尚未完成獨立官方查核與專業法律審查。
            </p>
          </section>
        )}
        {tab === "islands" && (
          <section className="page-content islands-page">
            <PageHeading
              eyebrow="THE CODEX ARCHIPELAGO"
              title="法典群島"
              text="在遙遠的星海中，仍有許多法則等待被想起。"
            />
            <div className="world-map">
              <img
                src={asset("world")}
                alt="星海中漂浮的金繼之庭與七座遠方島嶼"
                loading="lazy"
              />
              <button
                className="map-island-button"
                onClick={() => {
                  setTab("home");
                  setToast("已抵達金繼之庭。");
                }}
              >
                <span className="status-dot" />
                金繼之庭<small>侵權行為 · 探索家園</small>
                <ChevronRight size={15} />
              </button>
            </div>
            <div className="island-index">
              {islands.map((island) => (
                <button
                  disabled={!island.available}
                  key={island.id}
                  onClick={() => setTab("home")}
                >
                  <span>
                    {island.available ? <Leaf size={18} /> : <Lock size={17} />}
                  </span>
                  <div>
                    <strong>{island.name}</strong>
                    <small>
                      {island.chapter} ·{" "}
                      {island.available ? "練習區域開放" : "仍在遠方迷霧中"}
                    </small>
                  </div>
                  {island.available && <ChevronRight size={16} />}
                </button>
              ))}
            </div>
          </section>
        )}
        {tab === "codex" && (
          <section className="page-content">
            <PageHeading
              eyebrow="THE SPIRIT ARCHIVE"
              title="精靈圖鑑"
              text="法則不只是文字，也是陪你成長的微小生命。"
            />
            <button
              className="featured-spirit"
              onClick={() => setModal("spirit")}
            >
              <div className="spirit-card-glow" />
              <Spirit stage={Math.max(1, state.stage)} />
              <span className="spirit-number">No. 001 · CIVIL</span>
              <div>
                <small>金繼守護族 · 民法第184條</small>
                <h2>
                  拾珞 <span>SHURO</span>
                </h2>
                <p>
                  {stageNames[state.stage]} ·{" "}
                  {state.stage === 0
                    ? "尚未孵化，圖示為初生預覽"
                    : "已透過學習相遇"}
                </p>
              </div>
              <ChevronRight size={22} />
            </button>
            <div className="evolution-gallery">
              {["egg", "born", "growth"].map((id, i) => (
                <button
                  key={id}
                  onClick={() => setModal("spirit")}
                  className={state.stage < i ? "locked-art" : ""}
                >
                  <Spirit stage={i} thumbnail />
                  <strong>{stageNames[i]}</strong>
                  <small>{state.stage >= i ? "已收藏" : "等待記憶證據"}</small>
                </button>
              ))}
            </div>
            <div className="upcoming-spirits">
              {spirits
                .filter((s) => !s.available)
                .map((s) => (
                  <div key={s.id}>
                    <Lock size={18} />
                    <span>
                      <strong>{s.name}</strong>
                      <small>尚未開放 · 原畫與法條資料待製作</small>
                    </span>
                  </div>
                ))}
            </div>
          </section>
        )}
        {tab === "summon" && (
          <section className="page-content summon-page">
            <PageHeading
              eyebrow="A HOME FULL OF LITTLE REWARDS"
              title="星光小舖"
              text="用練習得到的結晶，為拾珞的家添一點光。"
            />
            <span className="resource-seal">
              <Diamond size={17} />
              {state.crystals} 顆記憶結晶
            </span>
            <p className="micro">
              每個知識點每天首次不靠提示答對，可獲得8經驗與2結晶。兌換後會立即擺放在家園，已擁有的裝飾可免費切換。
            </p>
            <div className="decoration-shop">
              {companionRules.decorations.map((item) => {
                const owned = state.ownedDecorations.includes(item.id);
                const active = state.equippedDecoration === item.id;
                return (
                  <article key={item.id} className="decoration-card">
                    <img src={asset(item.asset)} alt={item.name} />
                    <div>
                      <h2>{item.name}</h2>
                      <p>{item.description}</p>
                      <small>
                        {owned ? "已收藏" : `${item.price}顆結晶 · 永久收藏`}
                      </small>
                    </div>
                    <button
                      className="outline-button"
                      disabled={
                        busy ||
                        active ||
                        (!owned && state.crystals < item.price)
                      }
                      onClick={() =>
                        void change((s) =>
                          owned
                            ? equipDecoration(s, item.id)
                            : purchaseDecoration(s, item.id),
                        )
                          .then(() =>
                            setToast(
                              owned ? "已擺放到家園" : "兌換成功，已擺放到家園",
                            ),
                          )
                          .catch(() => {})
                      }
                    >
                      {active
                        ? "家園擺放中"
                        : owned
                          ? "擺放到家園"
                          : `兌換並擺放 · ${item.price}結晶`}
                    </button>
                    {!owned && state.crystals < item.price && (
                      <small>
                        再收集{item.price - state.crystals}顆即可兌換
                      </small>
                    )}
                  </article>
                );
              })}
            </div>
            {state.equippedDecoration && (
              <button
                className="quiet-button"
                disabled={busy}
                onClick={() =>
                  void change((s) => equipDecoration(s, null)).catch(() => {})
                }
              >
                收起家園裝飾
              </button>
            )}
            <p className="notice">
              裝飾只改變家園外觀。精靈成長來自陪伴經驗，法律熟練度依答題證據另計；沒有付費或隨機抽取。
            </p>
          </section>
        )}
      </main>
      <nav className="bottom-nav" aria-label="主要遊戲區域">
        {nav.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setTab(item.id);
              window.scrollTo({ top: 0, behavior: "instant" });
            }}
            className={tab === item.id ? "active" : ""}
            aria-current={tab === item.id ? "page" : undefined}
          >
            <item.icon size={21} strokeWidth={1.5} />
            <span>{item.name}</span>
            {tab === item.id && <i />}
          </button>
        ))}
      </nav>
      {playing && state.session && (
        <Trial
          key={state.session.id}
          state={state}
          onAnswer={answer}
          onNext={() => void advance()}
          onPause={() => {
            setPlaying(false);
            setTab("home");
          }}
          onFinish={() => void finish()}
          busy={busy}
        />
      )}
      {modal && (
        <Dialog
          title={
            modal === "install"
              ? "把拾珞加入手機主畫面"
              : modal === "settings"
                ? "守護者的旅行箱"
                : modal === "library"
                  ? "金繼之庭・法典圖書館"
                  : "拾珞的記憶檔案"
          }
          onClose={closeModal}
        >
          {modal === "install" ? (
            <InstallGuide
              state={state}
              install={install}
              onConsumed={() => setInstall(null)}
            />
          ) : modal === "settings" ? (
            <>
              <Settings
                state={state}
                onSettings={(settings) =>
                  change((s) => ({
                    ...setPracticeChapters(
                      s,
                      settings.enabledChapters,
                      settings.enabledStatuteIds,
                    ),
                    settings,
                  })).then(() => {})
                }
                onRestore={async (raw) => {
                  const restored = readBackup(raw);
                  await change(() => restored);
                  setPlaying(false);
                  setResult(null);
                }}
                onContent={async (raw) => {
                  await change((s) => importContent(s, raw));
                }}
              />
              <button
                className="outline-button"
                onClick={() => setModal("install")}
              >
                <Download size={16} />
                加入手機主畫面
              </button>
            </>
          ) : (
            <>
              {modal === "library" && <ScopeCoverage content={state.content} />}
              <div className="spirit-profile">
                <Spirit stage={modal === "library" ? 1 : state.stage} />
                <div>
                  <span className="eyebrow">FOREST GUARDIAN</span>
                  <h2>
                    拾珞 <small>SHURO</small>
                  </h2>
                  <p>{main.story}</p>
                  <span className="tag">
                    Lv.{growth.level} · {stageNames[state.stage]} · {state.xp}{" "}
                    陪伴經驗
                  </span>
                </div>
              </div>
              <div className="notice">
                盾牌與金繼只是記憶聯想，不取代精確法律要件。本批正文由使用者提供並指定發布，尚未獨立查核。
              </div>
              <GrowthPanel xp={state.xp} stage={state.stage} />
              <h3>五階形態預覽</h3>
              <div className="stage-previews">
                {companionRules.stages.map((s) => (
                  <div
                    key={s.stage}
                    className={
                      state.stage >= s.stage ? "unlocked" : "locked-preview"
                    }
                  >
                    <Spirit stage={s.stage} thumbnail />
                    <strong>{s.name}</strong>
                    <small>
                      {state.stage >= s.stage ? "已解鎖" : `${s.xp}陪伴經驗`}
                    </small>
                  </div>
                ))}
              </div>
              <h3>第184條的法律記憶紀錄</h3>
              <p className="micro">
                以下是獨立的知識點證據，與陪伴等級分開；其他法條的答題紀錄也會保存並參與複習安排。
              </p>
              <div className="knowledge-list">
                {points.map((k) => {
                  const p = state.progress.formal[k.id] ?? freshPoint();
                  return (
                    <details key={k.id}>
                      <summary>
                        <span>
                          {k.title}
                          <small>
                            {p.needsRecheck
                              ? "內容更新・需重新確認"
                              : tierNames[p.tier]}
                          </small>
                        </span>
                        <span className="knowledge-pips">
                          {[0, 1, 2, 3, 4].map((i) => (
                            <i
                              key={i}
                              className={p.attempts && i <= p.tier ? "lit" : ""}
                            />
                          ))}
                        </span>
                      </summary>
                      <p>{k.summary}</p>
                      <dl>
                        <dt>作答／正確</dt>
                        <dd>
                          {p.attempts}／{p.correct}
                        </dd>
                        <dt>提示／自行評分</dt>
                        <dd>
                          {p.hinted}／{p.selfRated}
                        </dd>
                        <dt>不同成功日期</dt>
                        <dd>{p.successfulDays.length} 天</dd>
                        <dt>已使用題型</dt>
                        <dd>
                          {p.types
                            .map((t) =>
                              t === "recall" ? "無提示回憶" : typeNames[t],
                            )
                            .join("、") || "尚未作答"}
                        </dd>
                        <dt>下次複習</dt>
                        <dd>
                          {p.dueAt
                            ? new Date(p.dueAt).toLocaleString("zh-TW")
                            : "完成首次練習後安排"}
                        </dd>
                      </dl>
                    </details>
                  );
                })}
              </div>
              <h3>法條文字 · 使用者提供，未獨立查核</h3>
              {state.content.statutes
                .filter((s) => s.nodes.length > 0)
                .map((s) => (
                  <div key={s.id} className="statute-text">
                    <strong>
                      民法{s.articleLabel} · {s.title}
                    </strong>
                    {s.nodes
                      .filter((n) => ["whole", "excerpt"].includes(n.segment))
                      .map((n) => (
                        <p key={n.id}>
                          {n.segment === "excerpt"
                            ? `第${n.paragraph}項${n.item ? `第${n.item}款` : ""}節錄：`
                            : ""}
                          {n.text}
                        </p>
                      ))}
                    <a href={s.source.url} target="_blank" rel="noreferrer">
                      前往全國法規資料庫 ↗
                    </a>
                    <small>
                      法規版本：{s.source.version}
                      ；查核日期：尚未完成；審查狀態：待審查。
                    </small>
                  </div>
                ))}
            </>
          )}
        </Dialog>
      )}
      {result && (
        <Dialog
          title={
            state.stage > result.startStage
              ? "有一束光，醒來了。"
              : "把今天的星光，好好收下。"
          }
          onClose={() => setResult(null)}
        >
          <div
            className={`result-scene ${state.stage > result.startStage ? "evolved" : ""}`}
          >
            <Spirit stage={state.stage} />
            <span className="eyebrow">
              {state.stage > result.startStage
                ? "A LITTLE GUARDIAN AWAKENS"
                : "EVERY MEMORY MATTERS"}
            </span>
            <h2>
              {state.stage > result.startStage
                ? `拾珞・${stageNames[state.stage]}`
                : "你的法則，亮了一點。"}
            </h2>
            <p>
              完成 {result.answers.length} 題 · 客觀正確{" "}
              {result.answers.filter((a) => a.correct).length} 題
            </p>
            <p className="level-result">
              {result.startXp !== undefined &&
              companionLevel(state.xp) > companionLevel(result.startXp)
                ? `升級！Lv.${companionLevel(result.startXp)} → Lv.${growth.level}`
                : `拾珞 Lv.${growth.level}`}{" "}
              · {stageNames[state.stage]}
            </p>
            <div className="result-rewards">
              <span>
                +{result.answers.reduce((n, a) => n + a.xp, 0)} 精靈經驗
              </span>
              <span>
                +{result.answers.reduce((n, a) => n + a.crystals, 0)} 記憶結晶
              </span>
            </div>
            <p className="micro">
              {result.answers.length
                ? "已逐題保存，下次將優先照顧到期與需要修復的記憶。"
                : "沒有完成題目也沒關係，下次再一起出發。"}
              <br />
              既有示範紀錄保留，正式練習進度另行累積。
            </p>
            <GrowthPanel xp={state.xp} stage={state.stage} />
            <button
              className="gold-button"
              onClick={() => {
                setResult(null);
                setTab("home");
              }}
            >
              回到精靈身邊
              <ArrowRight size={17} />
            </button>
            <button
              className="quiet-button"
              disabled={busy}
              onClick={() => void begin(result.duration)}
            >
              繼續練習
            </button>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
function PageHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <header className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{text}</p>
    </header>
  );
}
