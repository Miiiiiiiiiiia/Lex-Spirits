import spirits from "../data/spirits.json";
export const asset = (id: string) =>
  `${import.meta.env.BASE_URL}assets/${id}.webp`;
export const stageNames = [
  "沉睡精靈蛋",
  "初生精靈",
  "成長精靈",
  "覺醒精靈",
  "完全體精靈",
];
export function Spirit({
  stage = 0,
  className = "",
  thumbnail = false,
  spiritId = spirits.find((s) => s.available)!.id,
}: {
  stage?: number;
  className?: string;
  thumbnail?: boolean;
  spiritId?: string;
}) {
  const definition = spirits.find((s) => s.id === spiritId)!;
  const assets = definition.assets as Record<string, string | undefined>;
  const id = assets[["egg", "born", "growth", "awakened", "complete"][stage]];
  if (!id) return <span className="micro">原畫尚待製作</span>;
  return (
    <img
      className={`spirit-image ${className}`}
      src={asset(id + (thumbnail ? "-thumb" : ""))}
      alt={
        stage === 0
          ? "帶貓掌印的青瓷金繼精靈蛋"
          : `拾珞：${stageNames[stage]}，短腿圓臉、奶油色毛茸茸的小貓`
      }
      draggable="false"
    />
  );
}
