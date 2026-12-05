import { companionGrowth, companionRules } from "../engine/companion";
export function GrowthPanel({ xp, stage }: { xp: number; stage: number }) {
  const growth = companionGrowth(xp, stage);
  return (
    <section className="growth-panel" aria-label="精靈等級與成長進度">
      <div className="growth-heading">
        <strong>拾珞 · Lv.{growth.level}</strong>
        <span>{companionRules.stages[stage].name}</span>
      </div>
      <label>
        下一等級 · {growth.levelXp} / {companionRules.xpPerLevel} 經驗
        <progress
          aria-label="下一等級進度"
          value={growth.levelXp}
          max={companionRules.xpPerLevel}
        />
      </label>
      <p>
        再獲得 <strong>{growth.toLevel}</strong> 經驗，升到 Lv.
        {growth.level + 1}。
      </p>
      {growth.next ? (
        <>
          <label>
            下一形態 · {growth.next.name}
            <progress
              aria-label="下一形態進度"
              value={Math.max(0, xp - growth.stageStart)}
              max={growth.next.xp - growth.stageStart}
            />
          </label>
          <p>
            再獲得 <strong>{growth.nextStageXp}</strong> 經驗即可變化；累積門檻{" "}
            {growth.next.xp}。
          </p>
        </>
      ) : (
        <p>已達完全體，仍可持續提升等級與收集家園裝飾。</p>
      )}
      <p className="micro">
        所有法條都能陪伴成長。每個知識點每天首次不靠提示答對：+8 經驗、+2
        結晶。陪伴等級與法律熟練度分開計算。
      </p>
    </section>
  );
}
