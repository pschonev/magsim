import { X } from "lucide-react";
import { useEffect } from "react";
import type { TipLine } from "../../utils/tipLines";

interface HeatmapCellSheetProps {
  lines: TipLine[];
  onClose: () => void;
}

/** Bottom sheet that shows what a hover tooltip would show, for touch screens. */
export function HeatmapCellSheet({ lines, onClose }: HeatmapCellSheetProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Details"
      className="fixed inset-x-0 bottom-0 z-50 max-h-[40vh] overflow-y-auto rounded-t-xl border border-slate-700 bg-slate-900 p-3 pr-12 text-sm text-slate-100 shadow-[0_-4px_12px_rgba(0,0,0,0.3)]"
      style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
    >
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-100"
      >
        <X className="size-5" />
      </button>
      {lines.map((line, i) => (
        <p key={i}>
          {line.map((segment, j) =>
            segment.bold ? <strong key={j}>{segment.text}</strong> : <span key={j}>{segment.text}</span>,
          )}
        </p>
      ))}
    </div>
  );
}
