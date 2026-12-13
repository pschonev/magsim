import { DIVERGING } from "../../utils/palette";
import { useTheme } from "../../utils/ThemeProvider";
import { markOn } from "./charts/chartOptions";
import type { ConditionLine } from "./conditionLines";

/** Colours of the ▲ best and ▼ worst markers. */
export function useSideColors(): { best: string; worst: string } {
  const { chart: theme } = useTheme();
  return { best: markOn(DIVERGING.good, theme), worst: markOn(DIVERGING.bad, theme) };
}

/** The name of a condition in its ink, followed by its small grey detail such as the board. */
export function LineName({ line, className = "" }: { line: ConditionLine; className?: string }) {
  return (
    <span className={`min-w-0 truncate ${className}`}>
      <span
        className={`font-semibold ${line.ink ? "" : "text-slate-200"}`}
        style={line.ink ? { color: line.ink } : undefined}
      >
        {line.name}
      </span>
      {line.detail && <span className="text-[11px] text-slate-500"> · {line.detail}</span>}
    </span>
  );
}
