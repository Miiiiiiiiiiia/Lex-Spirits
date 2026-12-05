import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { downloadJson } from "./Settings";
import { makeBackup, type GameState } from "../storage/game";
export function InstallGuide({
  state,
  install,
  onConsumed,
}: {
  state: GameState;
  install: Event | null;
  onConsumed: () => void;
}) {
  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const [installed, setInstalled] = useState(standalone);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const refresh = () => setInstalled(standalone());
    const done = () => setInstalled(true);
    media.addEventListener("change", refresh);
    window.addEventListener("appinstalled", done);
    return () => {
      media.removeEventListener("change", refresh);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  async function promptInstall() {
    if (!install || busy) return;
    setBusy(true);
    try {
      const event = install as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: string }>;
      };
      await event.prompt();
      const choice = await event.userChoice;
      setMessage(
        choice.outcome === "accepted"
          ? "已送出安裝要求，請依手機提示完成。"
          : "你可以隨時回來加入主畫面。",
      );
    } catch {
      setMessage("請使用下方瀏覽器選單步驟加入主畫面。");
    } finally {
      onConsumed();
      setBusy(false);
    }
  }
  return (
    <section className="install-guide">
      <img
        className="install-cat-icon"
        src={`${import.meta.env.BASE_URL}assets/icon-cat-app-v3-192.png`}
        alt="法則精靈小貓桌面圖示"
      />
      <p>
        {installed
          ? "桌面 App 已就緒，可以從主畫面點小貓開始練習。"
          : "把拾珞放到手機主畫面，下次點小貓圖示就能開始練習。"}
      </p>
      {!installed && (
        <>
          {install && (
            <button
              className="primary-button"
              disabled={busy}
              onClick={() => void promptInstall()}
            >
              <Download size={18} />
              加入手機主畫面
            </button>
          )}
          <h3>iPhone／iPad</h3>
          <ol>
            <li>
              用 Safari 開啟遊戲；若目前在聊天 App 內，先選擇「在 Safari
              開啟」。
            </li>
            <li>點分享按鈕，選「加入主畫面」。</li>
            <li>若顯示「以網頁 App 開啟」，保持開啟，再點「加入」。</li>
          </ol>
          <h3>Android</h3>
          <ol>
            <li>用 Chrome 開啟遊戲。</li>
            <li>
              點右上角 ⋮，選「安裝應用程式」或「加入主畫面」，依提示完成。
            </li>
          </ol>
        </>
      )}
      <p className="micro">
        首次請連線開啟並等待快取完成，之後可離線練習。進度存於目前裝置的瀏覽器；更換瀏覽器或
        App 模式前，建議先備份，再於設定還原。
      </p>
      <button
        className="outline-button"
        onClick={() =>
          downloadJson(
            makeBackup(state),
            `lex-spirits-backup-${new Date().toISOString().slice(0, 10)}.json`,
          )
        }
      >
        <Download size={16} />
        備份目前進度
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
