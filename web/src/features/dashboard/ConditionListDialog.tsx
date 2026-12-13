import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { displayName } from "../../utils/names";
import { signedShift, type ConditionGroup, type ConditionLine } from "./conditionLines";
import { LineName, useSideColors } from "./ConditionParts";

const EDGE_COUNT = 5;
const FULL_LIST_THRESHOLD = 10;

interface ConditionListDialogProps {
  /** The group to show; null keeps the dialog closed. */
  group: ConditionGroup | null;
  racerName: string;
  onClose: () => void;
}

function Row({ rank, line, sideColor }: { rank: number; line: ConditionLine; sideColor: string }) {
  return (
    <tr className={line.noisy ? "opacity-50" : ""} title={line.title}>
      <td className="py-1 pr-2 text-right text-slate-500 tabular-nums">{rank}</td>
      <td className="py-1 pr-1" style={{ color: sideColor }} aria-hidden="true">
        {line.adjusted >= 0 ? "▲" : "▼"}
      </td>
      <td className="max-w-0 w-full py-1 pr-2">
        <div className="flex">
          <LineName line={line} />
        </div>
      </td>
      <td className="py-1 pr-3 text-right text-slate-500 tabular-nums">{signedShift(line.raw)}</td>
      <td className="py-1 pr-3 text-right text-slate-100 tabular-nums">{signedShift(line.adjusted)}</td>
      <td className="py-1 text-right text-slate-500 tabular-nums">{line.games.toLocaleString()}</td>
    </tr>
  );
}

function RankedTable({ group, expanded }: { group: ConditionGroup; expanded: boolean }) {
  const colors = useSideColors();
  const { lines } = group;
  const colorOf = (line: ConditionLine) => (line.adjusted >= 0 ? colors.best : colors.worst);
  const short = !expanded && lines.length > FULL_LIST_THRESHOLD;
  const shown = short ? lines.slice(0, EDGE_COUNT) : lines;
  const tail = short ? lines.slice(-EDGE_COUNT) : [];
  const tailStart = lines.length - tail.length;
  return (
    <table className="w-full text-sm">
      <thead className="text-[11px] text-slate-500">
        <tr>
          <th className="pr-2 text-right font-normal">#</th>
          <th />
          <th className="text-left font-normal">name</th>
          <th className="pr-3 text-right font-normal">raw</th>
          <th className="pr-3 text-right font-normal">adjusted</th>
          <th className="text-right font-normal">races</th>
        </tr>
      </thead>
      <tbody>
        {shown.map((line, i) => (
          <Row key={line.key} rank={i + 1} line={line} sideColor={colorOf(line)} />
        ))}
        {short && (
          <tr aria-hidden="true">
            <td colSpan={6} className="py-0.5 text-center text-slate-600">
              ⋯
            </td>
          </tr>
        )}
        {tail.map((line, i) => (
          <Row key={line.key} rank={tailStart + i + 1} line={line} sideColor={colorOf(line)} />
        ))}
      </tbody>
    </table>
  );
}

function DialogBody({ group, title, onClose }: { group: ConditionGroup; title: string; onClose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = !expanded && group.lines.length > FULL_LIST_THRESHOLD;
  return (
    <div className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-base font-bold text-slate-50">{title}</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-m-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <p className="text-xs text-slate-400">{group.explanation}</p>
      <div className={expanded ? "max-h-[70vh] overflow-y-auto" : ""}>
        <RankedTable group={group} expanded={expanded} />
      </div>
      {canExpand && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="rounded-md border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          Show all {group.lines.length}
        </button>
      )}
    </div>
  );
}

/** Modal with the full ranked list of one condition group; Escape, the backdrop and the close button dismiss it. */
export function ConditionListDialog({ group, racerName, onClose }: ConditionListDialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (group && !dialog.open) dialog.showModal();
    if (!group && dialog.open) dialog.close();
  }, [group]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 p-0 text-slate-200 backdrop:bg-black/60"
    >
      {group && (
        <DialogBody
          key={group.id}
          group={group}
          title={`${group.label} — ${displayName(racerName)}`}
          onClose={() => ref.current?.close()}
        />
      )}
    </dialog>
  );
}
