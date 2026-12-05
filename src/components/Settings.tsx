import { useState, useEffect } from "react";
import {
  Download,
  Upload,
  Volume2,
  Wind,
  HardDrive,
  BookOpen,
  Check,
} from "lucide-react";
import type { GameState } from "../storage/game";
import { makeBackup } from "../storage/game";
import { asset } from "./Spirit";
export function downloadJson(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Settings({
  state,
  onSettings,
  onRestore,
  onContent,
}: {
  state: GameState;
  onSettings: (settings: GameState["settings"]) => Promise<void>;
  onRestore: (raw: unknown) => Promise<void>;
  onContent: (raw: unknown) => Promise<void>;
}) {
  const [message, setMessage] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [size, setSize] = useState<string>("尚未計算");
  const [draftSettings, setDraftSettings] = useState(state.settings);
  useEffect(() => setDraftSettings(state.settings), [state.settings]);
  async function updateSettings(settings: GameState["settings"]) {
    const previous = draftSettings;
    setDraftSettings(settings);
    try {
      await onSettings(settings);
    } catch {
      setDraftSettings(previous);
      setMessage("設定未能保存，已還原，請重試。");
    }
  }
  async function loadFile(file: File, kind: "backup" | "content") {
    try {
      if (file.size > 5_000_000) throw Error("資料檔上限5MB，請拆分資料包");
      const raw = JSON.parse(await file.text());
      if (kind === "backup") await onRestore(raw);
      else await onContent(raw);
      setMessage(
        kind === "backup"
          ? "已還原本機備份。"
          : "題庫通過驗證並匯入；正式與示範內容仍分開。",
      );
      setFile(null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "匯入失敗");
    }
  }
  async function optionalCache(action: "download" | "clear" | "size") {
    try {
      if (!("caches" in window)) throw Error("此裝置不支援快取管理");
      const name =
        "lex-optional-" +
        new URL(import.meta.env.BASE_URL, location.href).pathname;
      const cache = await caches.open(name);
      if (action === "download") await cache.add(asset("world"));
      if (action === "clear") {
        await caches.delete(name);
        setSize("0.00 MB");
        setMessage("已清除選用地圖素材；核心遊戲不受影響。");
        return;
      }
      const all = await cache.keys();
      let bytes = 0;
      for (const key of all) {
        const r = await cache.match(key);
        bytes += (await r?.blob())?.size ?? 0;
      }
      setSize(`${(bytes / 1024 / 1024).toFixed(2)} MB`);
      setMessage(
        action === "download"
          ? "群島地圖已下載，可離線探索。"
          : "選用素材容量已更新。",
      );
    } catch (e) {
      setMessage(String(e));
    }
  }
  return (
    <div className="settings-content">
      <p className="notice">
        學習紀錄只儲存在此裝置的 IndexedDB，
        <strong>不同裝置不會自動同步</strong>
        。清除網站資料可能移除存檔，請定期匯出。
      </p>
      <h3>感官設定</h3>
      {[
        ["sound", "輕柔音效", Volume2],
        ["vibration", "作答震動（依裝置支援）", Check],
        ["reducedMotion", "減少動態", Wind],
      ].map(([key, label, Icon]) => (
        <label className="setting-row" key={key as string}>
          <span>
            {typeof Icon !== "string" && <Icon size={16} />} {label as string}
          </span>
          <input
            type="checkbox"
            checked={
              draftSettings[key as "sound" | "vibration" | "reducedMotion"]
            }
            onChange={(e) =>
              void updateSettings({
                ...draftSettings,
                [key as string]: e.target.checked,
              })
            }
          />
        </label>
      ))}
      <h3>存檔旅行箱</h3>
      <button
        className="setting-button"
        onClick={() =>
          downloadJson(makeBackup(state), "lex-spirits.lex-backup.json")
        }
      >
        <Download size={17} />
        匯出進度備份
      </button>
      <label className="setting-button">
        <Upload size={17} />
        選擇進度備份
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {file && (
        <div className="restore-confirm">
          <p>即將以「{file.name}」覆蓋本機進度。建議先匯出目前備份。</p>
          <button
            className="gold-button"
            onClick={() => void loadFile(file, "backup")}
          >
            確認還原這份備份
          </button>
          <button className="quiet-button" onClick={() => setFile(null)}>
            取消
          </button>
        </div>
      )}
      <h3>法典工坊 · 資料包管理</h3>
      <p className="micro">
        本版只提供標準 JSON
        的驗證、匯入及匯出，不會自動把講義轉成已審查法律教材。新增科目資料包需先符合規格。
      </p>
      <button
        className="setting-button"
        onClick={() => downloadJson(state.content, "lex-content-pack.json")}
      >
        <Download size={17} />
        匯出目前題庫格式
      </button>
      <label className="setting-button">
        <BookOpen size={17} />
        驗證並匯入資料包
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFile(f, "content");
          }}
        />
      </label>
      <h3>練習章節</h3>
      <p className="micro">選擇下一輪的出題範圍；至少保留一個章節。</p>
      <div className="chapter-settings">
        {[...new Set(state.content.questions.map((q) => q.chapterId))].map(
          (id) => (
            <label className="setting-row" key={id}>
              <span>
                {state.content.catalog.chapters.find((c) => c.id === id)
                  ?.name ?? "其他章節"}
              </span>
              <input
                type="checkbox"
                checked={draftSettings.enabledChapters.includes(id)}
                disabled={
                  draftSettings.enabledChapters.includes(id) &&
                  draftSettings.enabledChapters.length === 1
                }
                onChange={(e) =>
                  void updateSettings({
                    ...draftSettings,
                    enabledChapters: e.target.checked
                      ? [...draftSettings.enabledChapters, id]
                      : draftSettings.enabledChapters.filter((k) => k !== id),
                  })
                }
              />
            </label>
          ),
        )}
      </div>
      <h3>離線素材包</h3>
      <p className="micro">
        核心試煉與家園會自動快取；遠方群島圖僅在開啟群島頁或按下下載時載入。選用素材：
        {size}
      </p>
      <button
        className="setting-button"
        onClick={() => void optionalCache("download")}
      >
        <Download size={17} />
        下載群島地圖
      </button>
      <button
        className="setting-button"
        onClick={() => void optionalCache("size")}
      >
        <HardDrive size={17} />
        查看選用素材容量
      </button>
      <button
        className="quiet-button"
        onClick={() => void optionalCache("clear")}
      >
        移除選用地圖快取
      </button>
      <p role="status" className="settings-message">
        {message}
      </p>
    </div>
  );
}
