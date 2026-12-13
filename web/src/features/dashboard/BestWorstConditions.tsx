import { ChevronRight } from "lucide-react";
import { InfoTip } from "../../components/InfoTip";
import { extremes, signedShift, type ConditionGroup, type StatGroup } from "./conditionLines";
import { LineName, useSideColors } from "./ConditionParts";

const EMPTY_TEXT = "Not enough races with the current filters";
const COLUMNS = "grid-cols-[auto_auto_minmax(0,1fr)_auto_auto]";

interface BestWorstConditionsProps {
  /** Groups of the card, in display order; groups without candidates are hidden. */
  groups: ConditionGroup[];
  /** Plain rows shown after the ranked groups: player count and going first. */
  statGroups: StatGroup[];
  onOpen: (group: ConditionGroup) => void;
}

/** The boards, twist cards and opponents this racer does best and worst against, ranked by the adjusted shift. */
export function BestWorstConditions({ groups, statGroups, onOpen }: BestWorstConditionsProps) {
  const sideColor = useSideColors();
  const shown = groups.filter((g) => g.lines.length > 0);
  const empty = shown.length === 0 && statGroups.length === 0;
  return (
    <div className="h-full min-w-0 space-y-1.5 rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs">
      <div className="flex items-center gap-1.5">
        <h3 className="text-xs font-semibold text-slate-100">Best &amp; worst conditions</h3>
        <InfoTip label="More about best and worst conditions">
          <p>
            Raw: how much this racer&apos;s VP changes when the opponent is in the race, or on this board / twist card.
            Adjusted: the same minus the change every racer sees, so it shows what is special about this racer. Ranked
            by adjusted. Follows the dashboard filters; opponents need ≥100 shared races, boards and cards ≥200.
            Click a group for the full ranking.
          </p>
          <p>
            Player count and going first: VP change vs this racer&apos;s average, minus the change every racer sees;
            going first compares the first seat with the last.
          </p>
        </InfoTip>
      </div>
      {empty ? (
        <p className="text-[11px] text-slate-500">{EMPTY_TEXT}</p>
      ) : (
        <ul className={`grid items-baseline gap-x-3 gap-y-1 ${COLUMNS}`}>
          <li className="contents text-[11px] text-slate-500">
            <span className="col-span-3" />
            <span className="text-right">raw</span>
            <span className="text-right">adjusted</span>
          </li>
          {shown.map((group, g) => {
            const { best, worst } = extremes(group.lines, group.perSide);
            const rows = [
              ...best.map((line) => ({ line, side: "best" as const })),
              ...worst.map((line) => ({ line, side: "worst" as const })),
            ];
            return rows.map(({ line, side }, i) => {
              const spacing = i === 0 && g > 0 ? "mt-1.5" : "";
              const cell = `cursor-pointer ${spacing}`;
              return (
                <li
                  key={`${group.id}|${side}|${line.key}`}
                  title={line.title}
                  className="contents"
                  onClick={() => onOpen(group)}
                >
                  <span className={cell} style={{ color: sideColor[side] }} aria-hidden="true">
                    {side === "best" ? "▲" : "▼"}
                  </span>
                  <span className={`whitespace-nowrap text-[11px] text-slate-500 ${spacing}`}>
                    {i === 0 && (
                      <button
                        type="button"
                        aria-label={group.showAllLabel}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(group);
                        }}
                        className="inline-flex cursor-pointer items-center gap-0.5 rounded hover:text-slate-200"
                      >
                        {group.label}
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                  <LineName line={line} className={cell} />
                  <span className={`text-right text-slate-500 tabular-nums ${cell}`}>{signedShift(line.raw)}</span>
                  <span className={`text-right text-slate-100 tabular-nums ${cell}`}>{signedShift(line.adjusted)}</span>
                </li>
              );
            });
          })}
          {statGroups.map((group, g) =>
            group.rows.map((row, i) => {
              const spacing = i === 0 && (shown.length > 0 || g > 0) ? "mt-1.5" : "";
              return (
                <li key={`${group.label}|${row.key}`} title={row.title} className="contents">
                  <span className={spacing} aria-hidden="true" />
                  <span className={`whitespace-nowrap text-[11px] text-slate-500 ${spacing}`}>
                    {i === 0 ? group.label : ""}
                  </span>
                  <span className={`min-w-0 truncate font-semibold text-slate-200 ${spacing}`}>{row.name}</span>
                  <span className={`text-right text-slate-500 tabular-nums ${spacing}`}>
                    {row.raw === null ? "—" : signedShift(row.raw)}
                  </span>
                  <span className={`text-right text-slate-100 tabular-nums ${spacing}`}>{signedShift(row.adjusted)}</span>
                </li>
              );
            }),
          )}
        </ul>
      )}
    </div>
  );
}
