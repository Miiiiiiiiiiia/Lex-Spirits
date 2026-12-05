const options = [
  { id: "tort", label: "侵權行為 · §184～§198", chapters: ["tw.civil.tort"] },
  {
    id: "damages",
    label: "損害賠償 · §213～§218之1",
    chapters: ["tw.civil.damages"],
  },
  {
    id: "both",
    label: "兩個範圍都練",
    chapters: ["tw.civil.tort", "tw.civil.damages"],
  },
];
export function PracticeScope({
  chapters,
  onChange,
  disabled = false,
  name,
}: {
  chapters: string[];
  onChange: (chapters: string[]) => void;
  disabled?: boolean;
  name: string;
}) {
  return (
    <fieldset className="practice-scope">
      <legend>練習範圍</legend>
      <p className="micro">
        選一個範圍，立即套用下一次出題。切換時已作答紀錄會保留，尚未完成的題單將重新安排。
      </p>
      {options.map((option) => (
        <label className="setting-row" key={option.id}>
          <span>{option.label}</span>
          <input
            type="radio"
            name={name}
            checked={
              option.chapters.length === chapters.length &&
              option.chapters.every((id) => chapters.includes(id))
            }
            disabled={disabled}
            onChange={() => onChange(option.chapters)}
          />
        </label>
      ))}
    </fieldset>
  );
}
