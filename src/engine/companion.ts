import rules from "../data/companion-rewards.json";
export const companionRules = rules;
export function companionLevel(xp: number) {
  return 1 + Math.floor(Math.max(0, xp) / rules.xpPerLevel);
}
export function companionStage(xp: number) {
  return rules.stages.filter((s) => xp >= s.xp).at(-1)!.stage;
}
export function companionGrowth(xp: number, stage: number) {
  const level = companionLevel(xp);
  const next = rules.stages.find((s) => s.stage > stage);
  const start = rules.stages.find((s) => s.stage === stage)?.xp ?? 0;
  return {
    level,
    levelXp: xp % rules.xpPerLevel,
    toLevel: rules.xpPerLevel - (xp % rules.xpPerLevel),
    next,
    nextStageXp: next ? Math.max(0, next.xp - xp) : 0,
    stageStart: start,
  };
}
