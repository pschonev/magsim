import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BootProgress } from "../types/api";
import { BRAND_LIST } from "../utils/palette";

interface BootScreenProps {
  progress: BootProgress;
  error: string | null;
  /** Writes the stage and the percentage under the bar. */
  showPercent?: boolean;
  onRetry: () => void;
}

const SMOOTH_MS = 150;
/** A boot that finishes faster than this shows no boot screen at all. */
const BOOT_SCREEN_DELAY_MS = 300;
/** Closer than this many percent to the target, the bar snaps onto it. */
const SMOOTH_SNAP = 0.05;

const MESSAGES = [
  "Warming up the dice…",
  "Waxing the track…",
  "Waking up the racers…",
  "Arguing about the rules…",
  "Counting a lot of races…",
  "Teaching Mr Dice Guy to share…",
  "Lining up on the start tile…",
  "Ready… steady…",
];

const SEGMENT_EDGES = [
  { x: -10, width: 134 },
  { x: 124, width: 124 },
  { x: 248, width: 124 },
  { x: 372, width: 124 },
  { x: 496, width: 154 },
];
const SEGMENTS = SEGMENT_EDGES.map((edge, i) => ({ ...edge, color: BRAND_LIST[i] }));

const TRACK_START = 10;
const TRACK_WIDTH = 620;

function messageFor(percent: number): string {
  const index = Math.min(MESSAGES.length - 1, Math.floor((percent / 100) * MESSAGES.length));
  return MESSAGES[index];
}

function Track({ percent, message }: { percent: number; message: string }) {
  const revealed = (TRACK_WIDTH * Math.max(4, percent)) / 100;
  return (
    <svg
      viewBox="0 0 640 140"
      className="w-full"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Loading"
    >
      <defs>
        <clipPath id="boot-track-clip">
          <rect x="10" y="10" width="620" height="120" rx="60" />
        </clipPath>
        <clipPath id="boot-progress-clip">
          <rect x={TRACK_START} y="0" width={revealed} height="140" />
        </clipPath>
      </defs>
      <rect x="5" y="5" width="630" height="130" rx="65" fill="#ffffff" />
      <rect x="10" y="10" width="620" height="120" rx="60" fill="#000000" />
      <g clipPath="url(#boot-track-clip)">
        <g opacity="0.22">
          {SEGMENTS.map((s) => (
            <rect key={s.color} x={s.x} y="10" width={s.width} height="120" fill={s.color} stroke="#000000" strokeWidth="8" />
          ))}
        </g>
        <g clipPath="url(#boot-progress-clip)">
          {SEGMENTS.map((s) => (
            <rect key={s.color} x={s.x} y="10" width={s.width} height="120" fill={s.color} stroke="#000000" strokeWidth="8" />
          ))}
        </g>
      </g>
      <rect x="50" y="35" width="540" height="70" rx="10" fill="#000000" stroke="#ffffff" strokeWidth="6" />
      <text
        x="320"
        y="80"
        textAnchor="middle"
        fontSize="26"
        fill="#ffffff"
        letterSpacing="1"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {message.toUpperCase()}
      </text>
      <circle cx={TRACK_START + revealed - 4} cy="22" r="9" fill="#ffffff" stroke="#000000" strokeWidth="3" />
    </svg>
  );
}

/** The percent the bar shows: eases towards the target and never moves back, however often the target changes. */
function useSmoothedPercent(target: number): number {
  const [shown, setShown] = useState(target);
  const targetRef = useRef(target);
  targetRef.current = Math.max(targetRef.current, target);

  useEffect(() => {
    let current = targetRef.current;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const gap = targetRef.current - current;
      if (gap > 0) {
        current = gap < SMOOTH_SNAP ? targetRef.current : current + gap * (1 - Math.exp(-(now - last) / SMOOTH_MS));
        setShown(current);
      }
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return shown;
}

/** True once the boot screen has been up for `BOOT_SCREEN_DELAY_MS`: fast (cached) boots never flash a bar. */
function useDelayed(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), BOOT_SCREEN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return visible;
}

export function BootScreen({ progress, error, showPercent = false, onRetry }: BootScreenProps) {
  const percent = useSmoothedPercent(progress.percent);
  const visible = useDelayed();
  if (!visible && !error) return <div className="min-h-screen bg-slate-950" aria-busy="true" />;
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 p-6">
      <h1 className="font-display text-4xl tracking-tight text-slate-50">magsim</h1>
      <div className="w-full max-w-xl">
        {error ? (
          <div className="space-y-4 text-center">
            <Track percent={100} message="The race was rained out" />
            <p className="text-sm text-slate-300">Something went wrong while loading. Please try again.</p>
            <button
              type="button"
              onClick={onRetry}
              className="font-display inline-flex items-center justify-center gap-2 rounded-full border-2 border-slate-50 bg-indigo-600 px-5 py-2 text-sm text-on-accent hover:bg-indigo-500"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
            <details className="text-left text-[11px] text-slate-500">
              <summary className="cursor-pointer text-center">Details</summary>
              <div className="mt-2 break-words">{error}</div>
            </details>
          </div>
        ) : (
          <>
            <Track percent={percent} message={progress.message ?? messageFor(percent)} />
            {showPercent && (
              <p className="mt-3 text-center text-xs tabular-nums text-slate-400">
                {progress.stage} {Math.round(percent)}%
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
