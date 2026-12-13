import { ChevronRight } from "lucide-react";
import { InfoTip } from "../../components/InfoTip";
import { extremes, signedShift, type ConditionGroup } from "./conditionLines";
import { LineName, useSideColors } from "./ConditionParts";

const EMPTY_TEXT = "Not enough races with the current filters";

interface BoardMatchupConditionsProps {
  group: ConditionGroup;
  onOpen: (group: ConditionGroup) => void;
}

/** The opponent and board combinations this racer does best and worst in, beyond its usual board and opponent effects. */
export function BoardMatchupConditions({ group, onOpen }: BoardMatchupConditionsProps) {
  const sideColor = useSideColors();
  const { best, worst } = extremes(group.lines, group.perSide);
  const rows = [
    ...best.map((line) => ({ line, side: "best" as const })),
    ...worst.map((line) => ({ line, side: "worst" as const })),
  ];
  return (
    <div className="w-0 min-w-full space-y-1.5 rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs">
      <div className="flex items-center gap-1.5">
        <h3 className="text-xs font-semibold text-slate-100">
          <button
            type="button"
            aria-label={group.showAllLabel}
            onClick={() => onOpen(group)}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded hover:text-white"
          >
            {group.label}
            <ChevronRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
          </button>
        </h3>
        <InfoTip label="More about board × opponent">
          <p>{group.explanation}</p>
          <p>Follows the dashboard filters. Click a row for the full ranking.</p>
        </InfoTip>
      </div>
      {rows.length === 0 ? (
        <p className="text-[11px] text-slate-500">{EMPTY_TEXT}</p>
      ) : (
        <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-baseline gap-x-3 gap-y-1">
          <li className="contents text-[11px] text-slate-500">
            <span className="col-span-2" />
            <span className="text-right">raw</span>
            <span className="text-right">adjusted</span>
          </li>
          {rows.map(({ line, side }) => {
            const muted = line.noisy ? "opacity-50" : "";
            const cell = `cursor-pointer ${muted}`;
            return (
              <li
                key={`${side}|${line.key}`}
                title={line.title}
                className="contents"
                onClick={() => onOpen(group)}
              >
                <span className={cell} style={{ color: sideColor[side] }} aria-hidden="true">
                  {side === "best" ? "▲" : "▼"}
                </span>
                <LineName line={line} className={cell} />
                <span className={`text-right text-slate-500 tabular-nums ${cell}`}>{signedShift(line.raw)}</span>
                <span className={`text-right text-slate-100 tabular-nums ${cell}`}>{signedShift(line.adjusted)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
