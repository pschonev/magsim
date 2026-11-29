import { displayName, racerBlurb } from "../../../utils/names";
import type { EChartsOption } from "../../../components/EChart";
import type {
  AbilityBreakdownRowDTO,
  EnvironmentCellDTO,
  GlobalDynamicsRowDTO,
  MatchupCellDTO,
  TriggerInductionCellDTO,
  ValueShareDTO,
} from "../../../types/api";
import { type ECharts, format, graphic } from "echarts/core";
import { CHART_FONT } from "../../../utils/chartFont";
import { CATEGORY, DIVERGING, SERIES, readableText, visibleMark } from "../../../utils/palette";
import type { ChartTheme } from "../../../utils/theme";
import { rankTransform } from "./rank";

const SHIFT_STRONG_BAD = DIVERGING.strongBad;
const SHIFT_BAD = DIVERGING.bad;
const SHIFT_GOOD = DIVERGING.good;
const SHIFT_STRONG_GOOD = DIVERGING.strongGood;
export const PLAYER_COUNT_COLORS: readonly string[] = SERIES.players;
export const TURNS_COLOR = SERIES.turns;
export const VP_COLOR = SERIES.vp;
export const TRIGGERS_COLOR = SERIES.triggers;

export const BOARD_ORDER = ["Standard", "WildWilds", "WhirlyWorld", "TwistyTwirl"];
const SHORT_BOARDS: Record<string, string> = {
  Standard: "Mild Mile",
  WildWilds: "Wild",
  WhirlyWorld: "Whirly",
  TwistyTwirl: "Twisty",
};

export function sortBoards(names: string[]): string[] {
  const rank = (name: string) => {
    const i = BOARD_ORDER.indexOf(name);
    return i < 0 ? BOARD_ORDER.length : i;
  };
  return [...new Set(names)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export const shortBoard = (name: string) => SHORT_BOARDS[name] ?? name;

/** The racer's own colour as a label colour: the same hue, shifted until it reads on the chart background. */
export function readableOn(color: string, t: ChartTheme): string {
  return readableText(color, t.bg);
}

/** The racer's own colour for a dot or bar, shifted until it stands out from the chart background. */
export function markOn(color: string, t: ChartTheme): string {
  return visibleMark(color, t.bg);
}

/** The colour of the i-th player count, shifted to stand out from the chart background; chart and legend share it. */
export function playerCountColor(i: number, t: ChartTheme): string {
  return markOn(PLAYER_COUNT_COLORS[i % PLAYER_COUNT_COLORS.length], t);
}

export const fixed = (digits: number) => (v: number) => v.toFixed(digits);
export const signed = (digits: number) => (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(digits)}`;
export const signedPercent = (v: number) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;
export const signedWholePercent = (v: number) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(0)}%`;
export const wholePercent = (v: number) => `${(v * 100).toFixed(0)}%`;
export const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
/** Axis tick as a percentage with at most one decimal and no trailing zero (2.5%, 4%). */
export const axisPercent = (v: number) => `${Number((v * 100).toFixed(1))}%`;

export interface QuadrantRow {
  racer_name: string;
  color: string;
}

export interface ExtraTooltip<R extends QuadrantRow> {
  key: keyof R;
  label: string;
  format: (v: number) => string;
}

export interface QuadrantSpec<R extends QuadrantRow> {
  xKey: keyof R;
  yKey: keyof R;
  xTitle: string;
  yTitle: string;
  /** Shorter axis titles for narrow charts, where the long ones would crowd the plot. */
  xTitleShort?: string;
  yTitleShort?: string;
  quadLabels: [string, string, string, string];
  reverseX?: boolean;
  zeroCenter?: boolean;
  /** Where the quadrant line sits: a value, or the median of the racers. Default: middle of the data. */
  midX?: number | "median";
  midY?: number | "median";
  trendLine?: boolean;
  /** Axis and tooltip number format; default two decimals. */
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  extra?: ExtraTooltip<R>[];
}

interface RankAxis {
  ticks: number[];
  visTicks: number[];
}

function valueAxis(
  name: string,
  domain: [number, number],
  inverse: boolean,
  showGrid: boolean,
  rank: RankAxis | null,
  t: ChartTheme,
  format: (v: number) => string = fixed(2),
) {
  const baseText = { color: t.text };
  return {
    type: "value" as const,
    name,
    nameLocation: "middle" as const,
    nameGap: 34,
    nameTextStyle: { ...baseText, fontWeight: "bold" as const },
    min: domain[0],
    max: domain[1],
    inverse,
    axisLine: { onZero: false, lineStyle: { color: t.axisLine } },
    axisLabel: rank
      ? {
          ...baseText,
          customValues: rank.visTicks,
          formatter: (v: number) => {
            const i = rank.visTicks.findIndex((t) => Math.abs(t - v) < 1e-3);
            return i >= 0 ? format(rank.ticks[i]) : "";
          },
        }
      : {
          ...baseText,
          formatter: format,
          showMinLabel: false,
          showMaxLabel: false,
        },
    splitLine: { show: showGrid, lineStyle: { color: t.gridLine } },
  };
}

function absoluteDomain(values: number[], zeroCenter = false): { domain: [number, number]; mid: number } {
  if (zeroCenter) {
    const reach = Math.max(0.01, ...values.map(Math.abs)) * 1.15;
    return { domain: [-reach, reach], mid: 0 };
  }
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 0.01;
    max += 0.01;
  }
  const pad = (max - min) * 0.15;
  return { domain: [min - pad, max + pad], mid: (min + max) / 2 };
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

function leastSquares(xs: number[], ys: number[]): { slope: number; intercept: number } {
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
  const slope = sxx === 0 ? 0 : sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

/** Share of the plot a quadrant name sits in from the corner. */
const QUADRANT_INSET = 0.02;
/** Racer names kept on the map when the rest are hidden or crowded: the points furthest from the centre. */
const EXTREME_LABELS = 8;
/**
 * `hideOverlap` keeps the label of the host with the biggest symbol (ties: first drawn), so the symbol sizes rank the
 * names: corner names (24) over the extreme racers' names (22) over all other racers' names (18).
 */
const EXTREME_TWIN_SIZE = 22;
const QUADRANT_NAME_SIZE = 24;
/** Extra px around each racer name ([vertical, horizontal]) that other names must keep clear of. */
const LABEL_GAP = [4, 8];
/** Chart widths in px (maxWidth of the media queries) below which only the extreme names show / the axis titles shrink. */
const PHONE_CHART_WIDTH = 499;
const NARROW_CHART_WIDTH = 640;

export function buildQuadrantOption<R extends QuadrantRow>(
  allRows: R[],
  spec: QuadrantSpec<R>,
  rankView: boolean,
  t: ChartTheme,
): EChartsOption {
  const baseText = { color: t.text };
  const rows = allRows.filter(
    (r) => Number.isFinite(r[spec.xKey] as number) && Number.isFinite(r[spec.yKey] as number),
  );
  if (rows.length === 0) return {};
  const xs = rows.map((r) => r[spec.xKey] as number);
  const ys = rows.map((r) => r[spec.yKey] as number);
  const rankX = rankView ? rankTransform(xs) : null;
  const rankY = rankView ? rankTransform(ys) : null;
  const ranked = rankX !== null && rankY !== null;

  const px = ranked ? rankX.ranks : xs;
  const py = ranked ? rankY.ranks : ys;
  const absX = absoluteDomain(xs, spec.zeroCenter);
  const absY = absoluteDomain(ys, spec.zeroCenter);
  const domX: [number, number] = ranked ? [-0.05, 1.05] : absX.domain;
  const domY: [number, number] = ranked ? [-0.05, 1.05] : absY.domain;
  const pickMid = (fixed: number | "median" | undefined, values: number[], fallback: number) => {
    if (fixed === undefined) return fallback;
    return fixed === "median" ? median(values) : fixed;
  };
  const midX = ranked ? 0.5 : pickMid(spec.midX, xs, absX.mid);
  const midY = ranked ? 0.5 : pickMid(spec.midY, ys, absY.mid);
  const trend = spec.trendLine && !ranked && rows.length > 2 ? leastSquares(xs, ys) : null;

  const padX = (domX[1] - domX[0]) * QUADRANT_INSET;
  const padY = (domY[1] - domY[0]) * QUADRANT_INSET;
  const left = spec.reverseX ? domX[1] - padX : domX[0] + padX;
  const right = spec.reverseX ? domX[0] + padX : domX[1] - padX;
  const top = domY[1] - padY;
  const bottom = domY[0] + padY;
  const [tl, tr, bl, br] = spec.quadLabels;
  const quadrant = (x: number, y: number, text: string, position: "right" | "left", dy: number) => ({
    value: [x, y],
    label: { formatter: text, position, offset: [0, dy] },
  });

  const spanX = domX[1] - domX[0];
  const spanY = domY[1] - domY[0];
  const fromCentre = (i: number) => Math.hypot((px[i] - midX) / spanX, (py[i] - midY) / spanY);
  const extremes = rows
    .map((_, i) => i)
    .sort((a, b) => fromCentre(b) - fromCentre(a))
    .slice(0, EXTREME_LABELS);
  const isExtreme = new Set(extremes);
  /** Series-level name style; `show` here is what the phone media query switches off. A data item sets only its own colour and text. */
  const racerLabelStyle = {
    show: true,
    position: "top" as const,
    fontSize: 13,
    fontWeight: 700,
    textBorderColor: t.bg,
    textBorderWidth: 3,
    // Padding covers the full text height; `textMargin` ([vertical, horizontal]) grows the box `hideOverlap` tests, so names keep a visible gap.
    padding: [2, 6],
    textMargin: LABEL_GAP,
  };
  const racerLabelOf = (r: R) => ({ color: readableOn(r.color, t), formatter: displayName(r.racer_name) });
  const narrowTitles = {
    xAxis: { name: spec.xTitleShort ?? spec.xTitle },
    yAxis: { name: spec.yTitleShort ?? spec.yTitle },
    grid: { left: 56, right: 16, bottom: 60 },
  };

  return {
    baseOption: {
      backgroundColor: t.bg,
      animation: false,
      grid: { left: 70, right: 30, top: 30, bottom: 70 },
      xAxis: valueAxis(spec.xTitle, domX, spec.reverseX === true, ranked, ranked ? rankX : null, t, spec.xFormat),
      yAxis: valueAxis(spec.yTitle, domY, false, ranked, ranked ? rankY : null, t, spec.yFormat),
      dataZoom: [
        { type: "inside", xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseWheel: false, filterMode: "none" },
        { type: "inside", yAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseWheel: false, filterMode: "none" },
      ],
      tooltip: {
        trigger: "item",
        backgroundColor: t.tooltipBg,
        borderColor: t.tooltipBorder,
        textStyle: baseText,
        extraCssText: "max-width: 340px; white-space: normal;",
        formatter: (params: { seriesIndex: number; dataIndex: number }) => {
          if (params.seriesIndex !== 0) return "";
          const row = rows[params.dataIndex];
          const lines = [
            `<b>${displayName(row.racer_name)}</b>`,
            ...(racerBlurb(row.racer_name) ? [`<i>${racerBlurb(row.racer_name)?.split(" — ")[1]}</i>`] : []),
            `${spec.xTitle}: ${(spec.xFormat ?? fixed(2))(row[spec.xKey] as number)}`,
            `${spec.yTitle}: ${(spec.yFormat ?? fixed(2))(row[spec.yKey] as number)}`,
            ...(spec.extra ?? []).map((e) => `${e.label}: ${e.format(row[e.key] as number)}`),
          ];
          return lines.join("<br/>");
        },
      },
      series: [
        {
          type: "scatter",
          symbolSize: 18,
          z: 3,
          data: rows.map((r, i) => ({
            name: r.racer_name,
            value: [px[i], py[i]],
            itemStyle: { color: markOn(r.color, t), opacity: 0.9 },
            label: isExtreme.has(i) ? { show: false } : racerLabelOf(r),
          })),
          label: racerLabelStyle,
          labelLayout: { hideOverlap: true },
          markLine: {
            silent: true,
            symbol: "none",
            label: { show: false },
            lineStyle: { type: "dashed", color: t.reference },
            data: [{ xAxis: midX }, { yAxis: midY }],
          },
        },
        {
          // Invisible twin of the most extreme points: their names win over crowded neighbours and stay on phones.
          type: "scatter",
          symbolSize: EXTREME_TWIN_SIZE,
          z: 4,
          silent: true,
          tooltip: { show: false },
          itemStyle: { color: "transparent" },
          data: extremes.map((i) => ({ value: [px[i], py[i]], label: racerLabelOf(rows[i]) })),
          label: racerLabelStyle,
          labelLayout: { hideOverlap: true },
        },
        ...(trend
          ? [
              {
                type: "line" as const,
                silent: true,
                showSymbol: false,
                z: 2,
                tooltip: { show: false },
                lineStyle: { color: t.accent, width: 2, opacity: 0.8 },
                data: [domX[0], domX[1]].map((x) => [x, trend.intercept + trend.slope * x]),
              },
            ]
          : []),
        {
          // Invisible symbols just big enough to rank the corner names above every racer name in the overlap check.
          type: "scatter",
          symbolSize: QUADRANT_NAME_SIZE,
          z: 6,
          silent: true,
          tooltip: { show: false },
          itemStyle: { color: "transparent" },
          labelLayout: { hideOverlap: true },
          label: {
            show: true,
            color: t.text,
            textBorderColor: t.bg,
            textBorderWidth: 3,
            fontWeight: "bold",
            fontSize: 14,
          },
          data: [
            quadrant(left, top, tl, "right", 12),
            quadrant(right, top, tr, "left", 12),
            quadrant(left, bottom, bl, "right", -12),
            quadrant(right, bottom, br, "left", -12),
          ],
        },
      ],
    },
    media: [
      {
        query: { maxWidth: PHONE_CHART_WIDTH },
        option: { series: [{ label: { show: false }, labelLayout: { hideOverlap: true } }] },
      },
      { query: { maxWidth: NARROW_CHART_WIDTH }, option: narrowTitles },
    ],
  };
}

export const ABILITY_METRICS = [
  { label: "+ Self", key: "pos_self", side: -1, color: CATEGORY.teal },
  { label: "- Self", key: "neg_self", side: 1, color: CATEGORY.purple },
  { label: "- Others", key: "neg_other", side: -1, color: DIVERGING.strongBad },
  { label: "+ Others", key: "pos_other", side: 1, color: CATEGORY.lime },
] as const;

const ABILITY_GRID_MARGIN = 3;

const ABILITY_LEGEND: Record<string, string> = {
  "+ Self": "moves itself forward",
  "- Others": "sets others back",
  "- Self": "sets itself back",
  "+ Others": "moves others forward",
};

export type AbilityMetricKey = (typeof ABILITY_METRICS)[number]["key"];

/** `solo` shows only that metric, with the racers sorted by it; `null` shows all four in the incoming (net benefit) order. */
export function buildAbilityOption(
  allRows: AbilityBreakdownRowDTO[],
  racerColors: Record<string, string>,
  t: ChartTheme,
  narrow = false,
  solo: AbilityMetricKey | null = null,
): EChartsOption {
  const baseText = { color: t.text };
  const signedValue = (r: AbilityBreakdownRowDTO, m: (typeof ABILITY_METRICS)[number]) =>
    m.side * Math.abs(r[m.key]);
  const visible = ABILITY_METRICS.filter((m) => solo === null || m.key === solo);
  const rows = solo === null ? allRows : [...allRows].sort((a, b) => Math.abs(b[solo]) - Math.abs(a[solo]));
  const negativeEdge = rows.map((r) =>
    visible.filter((m) => m.side < 0).reduce((s, m) => s + signedValue(r, m), 0),
  );
  const positiveEdge = rows.map((r) =>
    visible.filter((m) => m.side > 0).reduce((s, m) => s + signedValue(r, m), 0),
  );
  const hasLeft = visible.some((m) => m.side < 0);
  const hasRight = visible.some((m) => m.side > 0);
  const minEdge = Math.min(0, ...negativeEdge);
  const maxEdge = Math.max(0, ...positiveEdge);
  const leftRoom = hasLeft && minEdge < 0 ? minEdge * (narrow ? 1.5 : 1.1) : -1;
  const domainMin = hasLeft ? leftRoom : -(maxEdge || 1) * (narrow ? 0.8 : 0.5);
  const domainMax = hasRight ? maxEdge * 1.05 || 1 : -domainMin * 0.05;
  const plotWidth = 100 - 2 * ABILITY_GRID_MARGIN;
  const zeroShare = -domainMin / (domainMax - domainMin);
  const leftCentre = ABILITY_GRID_MARGIN + (plotWidth * zeroShare) / 2;
  const rightCentre = ABILITY_GRID_MARGIN + (plotWidth * (1 + zeroShare)) / 2;
  const headerStyle = { color: t.text, fontSize: 12, fontWeight: "bold" as const };

  return {
    backgroundColor: t.bg,
    animation: false,
    grid: { left: `${ABILITY_GRID_MARGIN}%`, right: `${ABILITY_GRID_MARGIN}%`, top: narrow ? 120 : 96, bottom: 20 },
    title: narrow
      ? [
          { text: "◀ gains", left: 6, top: 6, textStyle: headerStyle },
          { text: "costs ▶", right: 6, top: 6, textStyle: headerStyle },
        ]
      : [
          ...(hasLeft
            ? [{ text: "◀ gains: own boosts, taking movement from others", left: `${leftCentre}%`, textAlign: "center", top: 6, textStyle: headerStyle }]
            : []),
          ...(hasRight
            ? [{ text: "costs: own setbacks, giving movement to others ▶", left: `${rightCentre}%`, textAlign: "center", top: 6, textStyle: headerStyle }]
            : []),
        ],
    xAxis: {
      type: "value",
      position: "top",
      min: domainMin,
      max: domainMax,
      name: narrow ? "" : "tiles per turn",
      nameLocation: "middle",
      nameGap: 22,
      nameTextStyle: { ...baseText, fontWeight: "bold" },
      axisLabel: {
        ...baseText,
        formatter: (v: number) => v.toFixed(2),
        showMinLabel: false,
        showMaxLabel: false,
      },
      axisLine: { lineStyle: { color: t.axisLine } },
      splitLine: { show: false },
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: rows.map((r) => r.racer_name),
      axisLabel: { show: false },
      axisTick: { show: false },
      axisLine: { show: false },
    },
    legend: {
      orient: "horizontal",
      top: 30,
      left: "center",
      data: ["+ Self", "- Others", "- Self", "+ Others"],
      selected: Object.fromEntries(ABILITY_METRICS.map((m) => [m.label, visible.includes(m)])),
      formatter: (name: string) => ABILITY_LEGEND[name] ?? name,
      textStyle: baseText,
    },
    tooltip: {
      trigger: "item",
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: baseText,
      extraCssText: "max-width: 340px; white-space: normal;",
      formatter: (p: { seriesName: string; name: string; value: number }) =>
        `<b>${displayName(p.name)}</b><br/>${p.seriesName}: ${Math.abs(p.value).toFixed(2)}${
          racerBlurb(p.name) ? `<br/><i>${racerBlurb(p.name)?.split(" — ")[1]}</i>` : ""
        }`,
    },
    series: [
      ...ABILITY_METRICS.map((m) => ({
        type: "bar" as const,
        name: m.label,
        stack: "total",
        itemStyle: { color: markOn(m.color, t) },
        barWidth: "70%",
        data: rows.map((r) => ({ value: signedValue(r, m), name: r.racer_name })),
      })),
      {
        type: "scatter" as const,
        symbolSize: 0,
        silent: true,
        tooltip: { show: false },
        z: 5,
        markLine: {
          silent: true,
          symbol: "none",
          label: { show: false },
          lineStyle: { type: "dashed" as const, color: t.reference },
          data: [{ xAxis: 0 }],
        },
        data: rows.map((r, i) => ({
          value: [negativeEdge[i], r.racer_name],
          label: {
            show: true,
            position: "left" as const,
            distance: 6,
            formatter: `{dot|●} ${displayName(r.racer_name)}`,
            color: t.text,
            rich: { dot: { color: racerColors[r.racer_name] ? markOn(racerColors[r.racer_name], t) : t.text, fontSize: 12 } },
            fontWeight: 700,
            fontSize: 11,
          },
        })),
      },
    ],
  };
}

export interface GlobalMetric {
  key: keyof GlobalDynamicsRowDTO;
  label: string;
  /** The value is a share (0.05 = 5 %) and is shown as a percentage. */
  share?: boolean;
}

export const GLOBAL_METRICS_A: readonly GlobalMetric[] = [
  { key: "avg_vp", label: "Avg VP" },
  { key: "avg_turns", label: "Avg Turns" },
  { key: "tightness", label: "Spread" },
  { key: "volatility", label: "Volatility" },
  { key: "trip_rate", label: "Trip Rate", share: true },
];

export const GLOBAL_METRICS_B: readonly GlobalMetric[] = [
  { key: "roll_sens", label: "Roll Sens", share: true },
  { key: "ability_payoff", label: "Extra VP When Active", share: true },
  { key: "going_first_bonus", label: "Going-First Bonus", share: true },
  { key: "lead_bonus", label: "Lead Bonus", share: true },
  { key: "abilities_triggered", label: "Abilities Triggered" },
];

export function sortedCounts(rows: GlobalDynamicsRowDTO[]): number[] {
  return [...new Set(rows.map((r) => r.racer_count))].sort((a, b) => a - b);
}

const BAR_GRID_LEFT = 55;
const BAR_GRID_RIGHT = 10;
/** Board names get two lines until a category is narrower than this many px; then they are tilted on one line. */
const MIN_UPRIGHT_SLOT = 42;
const TILT_DEGREES = 35;

/** `width` is the chart's width in px (0 while unknown); it decides whether the board names are tilted. */
export function buildGroupedBarOption(
  rows: GlobalDynamicsRowDTO[],
  key: keyof GlobalDynamicsRowDTO,
  label: string,
  t: ChartTheme,
  share = false,
  width = 0,
): EChartsOption {
  const baseText = { color: t.text };
  const boards = sortBoards(rows.map((r) => r.board));
  const counts = sortedCounts(rows);
  const tilted = width > 0 && (width - BAR_GRID_LEFT - BAR_GRID_RIGHT) / boards.length < MIN_UPRIGHT_SLOT;
  return {
    backgroundColor: t.bg,
    animation: false,
    title: { text: label, left: "center", textStyle: { ...baseText, fontSize: 13 } },
    grid: { left: BAR_GRID_LEFT, right: BAR_GRID_RIGHT, top: 40, bottom: tilted ? 58 : 40 },
    xAxis: {
      type: "category",
      data: boards,
      axisLabel: {
        ...baseText,
        interval: 0,
        fontSize: 10,
        rotate: tilted ? TILT_DEGREES : 0,
        formatter: (v: string) => (tilted ? shortBoard(v) : shortBoard(v).replace(" ", "\n")),
      },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: t.axisLine } },
    },
    yAxis: {
      type: "value",
      axisLabel: share ? { ...baseText, formatter: axisPercent } : baseText,
      splitLine: { lineStyle: { color: t.gridLine } },
    },
    tooltip: {
      trigger: "item",
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: baseText,
      formatter: (p: { name: string; seriesName: string; value: number }) =>
        `${p.name}, ${p.seriesName} players<br/><b>${label}</b>: ${share ? percent(p.value) : p.value.toFixed(3)}`,
    },
    series: counts.map((count, i) => ({
      type: "bar" as const,
      name: String(count),
      itemStyle: { color: playerCountColor(i, t) },
      data: boards.map((board) => {
        const row = rows.find((r) => r.board === board && r.racer_count === count);
        return row ? (row[key] as number) : null;
      }),
    })),
  };
}

export const TURNS_SERIES = "turns";
export const VP_SERIES = "vp";
export const TRIGGERS_SERIES = "triggers";

export interface ValueRange {
  min: number;
  max: number;
}

export function valueRange(rows: ValueShareDTO[], series: string): ValueRange {
  const values = rows.filter((r) => r.series === series).map((r) => r.value);
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** The value at which the cumulative share of the rows reaches one half. */
export function valueMedian(rows: ValueShareDTO[]): number {
  let total = 0;
  for (const r of [...rows].sort((x, y) => x.value - y.value)) {
    total += r.pct;
    if (total >= 0.5) return r.value;
  }
  return rows.at(-1)?.value ?? 0;
}

const shareAt = (rows: ValueShareDTO[], value: number) => rows.find((r) => r.value === value)?.pct ?? 0;

const LABEL_STEPS = [1, 2, 5, 10, 20, 25, 50, 100];
const TICK_CHAR_WIDTH = 6;
const TICK_GAP = 10;

/** Smallest round step (labels at multiples of it) that keeps neighbouring labels apart; 1 while the width is unknown. */
function labelStep(count: number, plotWidth: number, chars: number): number {
  if (plotWidth <= 0) return 1;
  const needed = (chars * TICK_CHAR_WIDTH + TICK_GAP) / (plotWidth / count);
  return LABEL_STEPS.find((s) => s >= needed) ?? LABEL_STEPS[LABEL_STEPS.length - 1];
}

/** Every value is a category; labels sit at a regular round step that fits `plotWidth` (px, 0 = unknown). */
function exactValueAxis(range: ValueRange, name: string, t: ChartTheme, plotWidth = 0) {
  const count = range.max - range.min + 1;
  const step = labelStep(count, plotWidth, String(range.max).length);
  return {
    type: "category" as const,
    data: Array.from({ length: count }, (_, i) => String(range.min + i)),
    name,
    nameLocation: "middle" as const,
    nameGap: 28,
    nameTextStyle: { color: t.text, fontWeight: "bold" as const },
    axisLabel: {
      color: t.text,
      fontSize: 10,
      interval: 0,
      formatter: (v: string) => (Number(v) % step === 0 ? v : ""),
    },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: t.axisLine } },
  };
}

const SHARE_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1];

/** Share axis that ends on a round tick, so the top label never sits between two ticks and overlaps its neighbour. */
function shareAxis(max: number, t: ChartTheme, showLabels = true, maxTicks = 5) {
  const interval = SHARE_STEPS.find((s) => max / s <= maxTicks) ?? 1;
  return {
    type: "value" as const,
    min: 0,
    max: Math.round(Math.ceil(max / interval) * interval * 1000) / 1000,
    interval,
    axisLabel: { color: t.text, fontSize: 10, show: showLabels, formatter: wholePercent },
    splitLine: { lineStyle: { color: t.gridLine } },
  };
}

const HISTOGRAM_GRID_LEFT = 50;
const HISTOGRAM_GRID_RIGHT = 20;

/** One histogram over exact values (game length in turns or total VP), with the median marked. `width`: chart width in px, 0 if unknown. */
export function buildValueHistogramOption(
  rows: ValueShareDTO[],
  range: ValueRange,
  axisName: string,
  color: string,
  t: ChartTheme,
  width = 0,
): EChartsOption {
  const median = valueMedian(rows);
  return {
    backgroundColor: t.bg,
    animation: false,
    grid: { left: HISTOGRAM_GRID_LEFT, right: HISTOGRAM_GRID_RIGHT, top: 40, bottom: 48 },
    title: {
      subtext: `median ${median}`,
      subtextStyle: { color: t.text, fontSize: 12 },
      left: "center",
      top: 0,
    },
    xAxis: exactValueAxis(range, axisName, t, width > 0 ? width - HISTOGRAM_GRID_LEFT - HISTOGRAM_GRID_RIGHT : 0),
    yAxis: shareAxis(Math.max(...rows.map((r) => r.pct)) * 1.05, t),
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.text },
      formatter: (p: unknown) => {
        const [point] = p as { name: string; value: number }[];
        return `<b>${point.name}</b> ${axisName}<br/>${percent(point.value)} of races`;
      },
    },
    series: [
      {
        type: "bar",
        barCategoryGap: "12%",
        itemStyle: { color },
        data: Array.from({ length: range.max - range.min + 1 }, (_, i) => shareAt(rows, range.min + i)),
        markLine: {
          silent: true,
          symbol: "none",
          label: { show: false },
          lineStyle: { type: "dashed", color: t.reference },
          data: [{ xAxis: String(median) }],
        },
      },
    ],
  };
}

const CURVES_GRID_LEFT = 44;
const CURVES_GRID_RIGHT = 12;
const CURVES_MAX_TICKS = 4;

/** Median of every player count in the rows, in the order of `allCounts` (the legend's order). */
export function mediansByPlayerCount(
  rows: ValueShareDTO[],
  allCounts: number[],
): { count: number; index: number; median: number }[] {
  return allCounts.flatMap((count, index) => {
    const own = rows.filter((r) => r.racer_count === count);
    return own.length === 0 ? [] : [{ count, index, median: valueMedian(own) }];
  });
}

/**
 * Small multiple for one board: one curve per player count, on the shared range and share axis.
 * `allCounts` fixes each count's colour to its place in the legend; `width` is the chart width in px (0 if unknown).
 */
export function buildBoardCurvesOption(
  rows: ValueShareDTO[],
  range: ValueRange,
  maxShare: number,
  axisName: string,
  showAxis: boolean,
  t: ChartTheme,
  baseline: ValueShareDTO[] = [],
  allCounts: number[] = [],
  width = 0,
): EChartsOption {
  const counts = [...new Set(rows.flatMap((r) => (r.racer_count === null ? [] : [r.racer_count])))].sort(
    (a, b) => a - b,
  );
  const colorIndex = (count: number, own: number) => {
    const shared = allCounts.indexOf(count);
    return shared >= 0 ? shared : own;
  };
  const axis = exactValueAxis(
    range,
    axisName,
    t,
    width > 0 ? width - CURVES_GRID_LEFT - CURVES_GRID_RIGHT : 0,
  );
  return {
    backgroundColor: t.bg,
    animation: false,
    grid: { left: CURVES_GRID_LEFT, right: CURVES_GRID_RIGHT, top: 10, bottom: showAxis ? 40 : 12 },
    xAxis: { ...axis, axisLabel: { ...axis.axisLabel, show: showAxis } },
    yAxis: shareAxis(maxShare, t, true, CURVES_MAX_TICKS),
    tooltip: {
      trigger: "axis",
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.text },
      formatter: (p: unknown) => {
        const points = p as { name: string; seriesName: string; value: number }[];
        return `<b>${points[0].name}</b> ${axisName}<br/>${points
          .map((point) =>
            point.seriesName === "All races"
              ? `all races: ${percent(point.value)}`
              : `${point.seriesName} players: ${percent(point.value)}`,
          )
          .join("<br/>")}`;
      },
    },
    series: [
      ...(baseline.length > 0
        ? [
            {
              type: "line" as const,
              name: "All races",
              silent: true,
              showSymbol: false,
              lineStyle: { width: 0 },
              itemStyle: { color: t.reference },
              areaStyle: { color: t.reference, opacity: 0.28 },
              z: 0,
              data: Array.from({ length: range.max - range.min + 1 }, (_, k) => shareAt(baseline, range.min + k)),
            },
          ]
        : []),
      ...counts.map((count, i) => {
      const own = rows.filter((r) => r.racer_count === count);
      const color = playerCountColor(colorIndex(count, i), t);
      return {
        type: "line" as const,
        name: String(count),
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        areaStyle: { color, opacity: 0.12 },
        data: Array.from({ length: range.max - range.min + 1 }, (_, k) => shareAt(own, range.min + k)),
      };
    }),
    ],
  };
}

export interface HeatmapCell {
  x: string;
  y: string;
  value: number;
  tip: string;
}

export interface HeatmapGroup {
  labels: string[];
  fontSize: number;
  offset: number;
  accentFrom?: number;
  accentTo?: number;
}

export interface HeatmapAxis {
  keys: (string | null)[];
  labels: string[];
  stagger: boolean;
  groups: HeatmapGroup[];
  accent?: boolean[];
  descriptions?: Record<string, string>;
}

export interface ColorScale {
  neutral: number;
  strong: number;
}

export const PERCENT_SCALE: ColorScale = { neutral: 0.1, strong: 0.35 };
export const VP_SCALE: ColorScale = { neutral: 0.15, strong: 0.5 };
export const TRIGGER_SCALE: ColorScale = { neutral: 0.15, strong: 0.6 };
export const TRIGGER_COUNT_SCALE: ColorScale = { neutral: 0.5, strong: 3 };

export function plainAxis(names: string[]): HeatmapAxis {
  return { keys: names, labels: names.map(displayName), stagger: true, groups: [] };
}

const STAGGER_SLOTS = 6;
const STAGGER_ROW_HEIGHT = 13;
const ROTATED_LABEL_HEIGHT = 100;
/**
 * Narrowest column in px at which staggered horizontal names (six slots, so a name has six columns of room) do not
 * touch; narrower columns get names rotated by 90 degrees. A container that scrolls horizontally can use this as its
 * minimum column width to avoid rotating.
 */
export const HEATMAP_MIN_STAGGER_COLUMN = 16;
/** Space above (and below) the outermost label row, and the height of the group names that sit on the outermost offset of the staggered layout. */
const HEATMAP_EDGE_AIR = 12;
const HEATMAP_GROUP_LABEL_HEIGHT = 20;
const HEATMAP_SIDE_LABELS = 220;
/** Left margin 84 plus right margin 10 of the narrow layout. */
const HEATMAP_NARROW_SIDE_LABELS = 94;
/** Narrowest column in px that fits a two-line group name over four columns / a one-digit sub-header. */
const GROUP_NAME_MIN_COLUMN = 14;
const SUB_HEADER_MIN_COLUMN = 10;
/** Label margin (8) plus clear air between the tip of the longest rotated group name and the section heading row above it. */
const ROTATED_GROUP_GAP = 16;
const PAGE_PADDING = 48;

/** Whether the columns would be narrower than `HEATMAP_MIN_STAGGER_COLUMN` in the current viewport. */
function columnsTooNarrow(columns: number): boolean {
  return (window.innerWidth - HEATMAP_SIDE_LABELS - PAGE_PADDING) / columns < HEATMAP_MIN_STAGGER_COLUMN;
}

/** Maps a shift to [-1, 1]: a grey zone up to `neutral`, saturated colours from `strong` on. */
function scaled(value: number, { neutral, strong }: ColorScale): number {
  const size = Math.abs(value);
  const sign = Math.sign(value);
  if (size <= neutral) return (sign * size) / neutral / 3;
  return sign * Math.min(1, 1 / 3 + ((2 / 3) * (size - neutral)) / (strong - neutral));
}

export function heatmapColors(t: ChartTheme): string[] {
  return [SHIFT_STRONG_BAD, SHIFT_BAD, t.shiftBadTint, t.shiftMid, t.shiftGoodTint, SHIFT_GOOD, SHIFT_STRONG_GOOD];
}

export function buildHeatmapOption(
  axis: HeatmapAxis,
  ys: string[],
  cells: HeatmapCell[],
  t: ChartTheme,
  scale: ColorScale,
  narrow = false,
  touch = false,
): EChartsOption {
  const baseText = { color: t.text };
  const xIndex = new Map(axis.keys.flatMap((k, i) => (k === null ? [] : [[k, i] as const])));
  const yIndex = new Map(ys.map((y, i) => [y, i]));
  const rotate = axis.stagger && (narrow || columnsTooNarrow(axis.keys.length));
  const staggerHeight = rotate ? ROTATED_LABEL_HEIGHT : (STAGGER_SLOTS / 2) * STAGGER_ROW_HEIGHT;
  const groupHeight = axis.groups.reduce((sum, g) => sum + g.offset, 0);
  const chrome = axis.stagger
    ? HEATMAP_EDGE_AIR + staggerHeight + (axis.groups.length > 0 ? groupHeight + HEATMAP_GROUP_LABEL_HEIGHT : 0)
    : HEATMAP_EDGE_AIR + groupHeight;
  const bottomChrome = rotate ? (axis.groups.length > 0 ? groupHeight + 30 : 12) : chrome;
  const mainLabel = { ...baseText, rotate: 0, interval: 0, fontSize: 11, fontWeight: 600 };
  const groupText = (group: HeatmapGroup, singleLine: boolean) => (value: string, index: number) => {
    if (value === "") return "";
    const accent = group.accentFrom !== undefined && index >= group.accentFrom && index <= (group.accentTo ?? Number.POSITIVE_INFINITY);
    return `{${accent ? "accent" : "plain"}|${singleLine ? value.replace(/\n/g, " ") : value}}`;
  };
  const groupAxis = (group: HeatmapGroup, position: "top" | "bottom") => ({
    type: "category" as const,
    data: group.labels,
    position,
    offset: group.offset + (axis.stagger && (!rotate || position === "top") ? staggerHeight : 0),
    triggerEvent: true,
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: {
      interval: 0,
      hideOverlap: true,
      fontSize: group.fontSize,
      fontWeight: "bold" as const,
      lineHeight: group.fontSize + 3,
      formatter: groupText(group, false),
      rich: {
        plain: { color: t.text, fontSize: group.fontSize, fontWeight: "bold" as const, lineHeight: group.fontSize + 3 },
        accent: { color: t.accent, fontSize: group.fontSize, fontWeight: "bold" as const, lineHeight: group.fontSize + 3 },
      },
    },
  });
  // Horizontal names alternate between top and bottom and between rows, so neighbours never collide.
  const staggeredAxis = (slot: number) => ({
    type: "category" as const,
    data: axis.labels.map((label, i) => (i % STAGGER_SLOTS === slot ? label : "")),
    position: slot % 2 === 0 ? ("top" as const) : ("bottom" as const),
    offset: Math.floor(slot / 2) * STAGGER_ROW_HEIGHT,
    triggerEvent: true,
    axisTick: { show: false },
    axisLine: { show: slot === 1 },
    axisLabel: {
      ...baseText,
      rotate: 0,
      interval: 0,
      fontSize: 10.5,
      fontWeight: 600,
      margin: 4,
      hideOverlap: true,
      formatter: (value: string, index: number) =>
        value !== "" && axis.accent?.[index] ? `{accent|${value}}` : value,
      rich: { accent: { color: t.accent, fontSize: 10.5, fontWeight: "bold" as const } },
    },
  });
  const rotatedAxis = {
    type: "category" as const,
    data: axis.labels,
    position: "top" as const,
    triggerEvent: true,
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: { ...baseText, rotate: 90, interval: 0, fontSize: 10, margin: 4, hideOverlap: true },
  };
  const xAxes = rotate
    ? [rotatedAxis, ...axis.groups.map((g) => groupAxis(g, "bottom")), ...axis.groups.map((g) => groupAxis(g, "top"))]
    : axis.stagger
    ? [
        ...[1, 0, 2, 3, 4, 5].map(staggeredAxis),
        ...axis.groups.map((g) => groupAxis(g, "bottom")),
        ...axis.groups.map((g) => groupAxis(g, "top")),
      ]
    : [
        { type: "category" as const, data: axis.labels, position: "bottom" as const, triggerEvent: true, axisTick: { show: false }, axisLabel: mainLabel },
        {
          type: "category" as const,
          data: axis.labels,
          position: "top" as const,
          triggerEvent: true,
          axisTick: { show: false },
          axisLine: { show: false },
          axisLabel: mainLabel,
        },
        ...axis.groups.map((g) => groupAxis(g, "bottom")),
        ...axis.groups.map((g) => groupAxis(g, "top")),
      ];
  const sideAxisLabel = { ...baseText, interval: 0, fontSize: narrow ? 10 : 11, fontWeight: 600, formatter: displayName };
  /**
   * Responsive overrides for the horizontal-name layout (matched against the chart's own width, so they follow a resize):
   * below `GROUP_NAME_MIN_COLUMN` px per column the group names are rotated on one line, below `SUB_HEADER_MIN_COLUMN`
   * the per-column sub-headers (4 5 6 Σ) are dropped and the tooltip carries the information.
   */
  const groupedColumnsMedia = () => {
    const sideWidth = narrow ? HEATMAP_NARROW_SIDE_LABELS : HEATMAP_SIDE_LABELS;
    const widthFor = (column: number) => axis.keys.length * column + sideWidth;
    const [names, ...sections] = axis.groups;
    const font = `bold ${names.fontSize}px ${CHART_FONT}`;
    const longestName = Math.max(...names.labels.map((l) => format.getTextRect(l.replace(/\n/g, " "), font).width));
    const sectionOffset = names.offset + Math.ceil(longestName) + ROTATED_GROUP_GAP;
    const extra = Math.max(0, sectionOffset - (sections[0]?.offset ?? 0));
    const rotatedChrome = HEATMAP_EDGE_AIR + groupHeight + extra;
    const groupOverrides = [
      { axisLabel: { rotate: 90, hideOverlap: true, formatter: groupText(names, true) } },
      ...sections.map((group) => ({ offset: group.offset + extra })),
    ];
    const rotated = {
      grid: { top: rotatedChrome, bottom: rotatedChrome },
      xAxis: [{}, {}, ...groupOverrides, ...groupOverrides],
    };
    const noSubHeaders = { xAxis: [{ axisLabel: { show: false } }, { axisLabel: { show: false } }] };
    return [
      { query: { maxWidth: widthFor(GROUP_NAME_MIN_COLUMN) }, option: rotated },
      { query: { maxWidth: widthFor(SUB_HEADER_MIN_COLUMN) }, option: noSubHeaders },
    ];
  };
  const unit = {
    backgroundColor: t.bg,
    animation: false,
    grid: { left: narrow ? 84 : 110, right: narrow ? 10 : 110, top: chrome, bottom: bottomChrome },
    xAxis: xAxes,
    yAxis: [
      { type: "category", data: ys, inverse: true, position: "left", triggerEvent: true, axisLabel: sideAxisLabel },
      ...(narrow
        ? []
        : [
            {
              type: "category" as const,
              data: ys,
              inverse: true,
              position: "right" as const,
              triggerEvent: true,
              axisTick: { show: false },
              axisLine: { show: false },
              axisLabel: sideAxisLabel,
            },
          ]),
    ],
    visualMap: {
      type: "continuous",
      show: false,
      min: -1,
      max: 1,
      inRange: { color: heatmapColors(t) },
    },
    tooltip: touch
      ? { show: false }
      : {
          backgroundColor: t.tooltipBg,
          borderColor: t.tooltipBorder,
          textStyle: baseText,
          extraCssText: "max-width: 340px; white-space: normal;",
          formatter: (p: { dataIndex: number }) => {
            return cells[p.dataIndex].tip;
          },
        },
    series: [
      {
        type: "heatmap",
        xAxisIndex: 0,
        yAxisIndex: 0,
        progressive: 0,
        animation: false,
        data: cells.map((c) => [xIndex.get(c.x) ?? 0, yIndex.get(c.y) ?? 0, scaled(c.value, scale)]),
      },
    ],
  };
  if (axis.stagger || axis.groups.length === 0) return unit;
  return { baseOption: unit, media: groupedColumnsMedia() };
}

function lightThemeActive(): boolean {
  return document.documentElement.dataset.theme === "light";
}

export function attachHeatmapHighlight(
  columns: number,
  rows: number,
  isGap: (column: number) => boolean,
  descriptions: Record<string, string> = {},
  onLabelTap?: (label: string, text: string) => void,
): (chart: ECharts) => () => void {
  return (chart) => {
    const zr = chart.getZr();
    const tip = document.createElement("div");
    tip.style.cssText =
      "position:absolute;z-index:20;display:none;max-width:320px;padding:8px 10px;border-radius:6px;font-size:12px;line-height:1.4;pointer-events:none;background:var(--color-slate-900);border:1px solid var(--color-slate-700);color:var(--color-slate-100);box-shadow:0 4px 12px rgba(0,0,0,.3)";
    const labelOf = (params: { value?: unknown }) =>
      String(params.value ?? "")
        .replace(/^\{\w+\|([\s\S]*)\}$/, "$1")
        .replace(/\n/g, " ");
    const showLabelTip = (params: { value?: unknown; event?: { offsetX: number; offsetY: number } }) => {
      const label = labelOf(params);
      const text = descriptions[label];
      if (!text || !params.event) return;
      chart.dispatchAction({ type: "hideTip" });
      tip.innerHTML = `<b>${displayName(label)}</b><br/>${text}`;
      tip.style.left = `${params.event.offsetX + 12}px`;
      tip.style.top = `${params.event.offsetY + 12}px`;
      tip.style.display = "block";
    };
    const hideLabelTip = () => {
      tip.style.display = "none";
    };
    const tapLabel = (params: { value?: unknown }) => {
      const label = labelOf(params);
      const text = descriptions[label];
      if (text) onLabelTap?.(label, text);
    };
    const labelEvents = onLabelTap
      ? ([["click", tapLabel]] as const)
      : ([["mouseover", showLabelTip], ["mouseout", hideLabelTip]] as const);
    if (!onLabelTap) chart.getDom().appendChild(tip);
    for (const component of ["xAxis", "yAxis"]) {
      for (const [name, handler] of labelEvents) chart.on(name, { componentType: component }, handler);
    }
    const makeLine = () =>
      new graphic.Rect({
        silent: true,
        ignore: true,
        z: 100,
        shape: { x: 0, y: 0, width: 0, height: 0 },
        style: { fill: "none", lineWidth: 1.5 },
      });
    const column = makeLine();
    const row = makeLine();
    zr.add(column);
    zr.add(row);

    let lastCell = "";
    const hide = () => {
      lastCell = "";
      column.hide();
      row.hide();
    };
    const move = (event: { offsetX: number; offsetY: number }) => {
      const first = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [0, 0]);
      const last = chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [columns - 1, rows - 1]);
      if (columns < 2 || rows < 2 || !Array.isArray(first) || !Array.isArray(last)) return;
      const bandWidth = (last[0] - first[0]) / (columns - 1);
      const bandHeight = (last[1] - first[1]) / (rows - 1);
      const ix = Math.round((event.offsetX - first[0]) / bandWidth);
      const iy = Math.round((event.offsetY - first[1]) / bandHeight);
      if (ix < 0 || iy < 0 || ix >= columns || iy >= rows || isGap(ix)) return hide();
      const cellKey = `${ix}:${iy}`;
      if (cellKey === lastCell) return;
      lastCell = cellKey;
      const stroke = lightThemeActive() ? "#27231b" : "#f4f4f4";
      const left = first[0] - bandWidth / 2;
      const top = first[1] - bandHeight / 2;
      column.attr({
        shape: { x: left + ix * bandWidth, y: top, width: bandWidth, height: rows * bandHeight },
        style: { stroke },
      });
      row.attr({
        shape: { x: left, y: top + iy * bandHeight, width: columns * bandWidth, height: bandHeight },
        style: { stroke },
      });
      column.show();
      row.show();
    };
    zr.on("mousemove", move);
    zr.on("globalout", hide);
    return () => {
      zr.off("mousemove", move);
      zr.off("globalout", hide);
      for (const [name, handler] of labelEvents) chart.off(name, handler);
      tip.remove();
      zr.remove(column);
      zr.remove(row);
    };
  };
}

export function matchupCells(rows: MatchupCellDTO[], usePercent: boolean, adjusted: boolean): HeatmapCell[] {
  return rows.map((r) => {
    const percentShift = adjusted ? r.adjusted_percentage_shift : r.percentage_shift;
    const vpShift = adjusted ? r.adjusted_residual_matchup : r.residual_matchup;
    return {
      x: r.opponent_name,
      y: r.racer_name,
      value: usePercent ? percentShift : vpShift,
      tip: `<b>${displayName(r.racer_name)}</b> vs <b>${displayName(r.opponent_name)}</b><br/>${signedPercent(r.percentage_shift)} (${signed(2)(r.residual_matchup)} VP)<br/>adjusted for the opponent's average: ${signedPercent(r.adjusted_percentage_shift)} (${signed(2)(r.adjusted_residual_matchup)} VP)<br/>${r.games_together.toLocaleString()} games together`,
    };
  });
}

export function triggerCells(rows: TriggerInductionCellDTO[], usePercent: boolean, adjusted: boolean): HeatmapCell[] {
  return rows.map((r) => {
    const percentShift = adjusted ? r.adjusted_relative_shift : r.relative_shift;
    const countShift = adjusted ? r.adjusted_absolute_shift : r.absolute_shift;
    return {
      x: r.opponent_name,
      y: r.racer_name,
      value: usePercent ? percentShift : countShift,
      tip: `<b>${displayName(r.racer_name)}</b> triggers ${signedPercent(r.relative_shift)} (${signed(2)(r.absolute_shift)} per race) when <b>${displayName(r.opponent_name)}</b> is in the race<br/>${r.avg_triggers_with.toFixed(2)} vs ${r.baseline_triggers.toFixed(2)} triggers per race on average<br/>adjusted for the opponent's average: ${signedPercent(r.adjusted_relative_shift)}<br/>${r.games_together.toLocaleString()} games together`,
    };
  });
}

const PLAIN_BOARD_ORDER = ["Standard", "WildWilds", "WhirlyWorld", "TwistyTwirl"];
const LAST_TWIST_GROUP = "Fans Demand Chaos";

function breakWords(name: string): string {
  return name.replace(/ /g, "\n");
}

const ALL = "All";
const TOTAL_LABEL = "Σ";

/** Name of the board, twist card or ALL (all boards) a cell belongs to. */
function environmentName(r: EnvironmentCellDTO): string {
  return r.twist ?? r.board ?? ALL;
}

function environmentKey(count: number | null, name: string): string {
  return `${count ?? ALL}|${name}`;
}

function environmentTitle(r: EnvironmentCellDTO): string {
  const players = r.racer_count === null ? "all player counts" : `${r.racer_count} players`;
  const place = displayName(r.twist ?? r.board ?? "all boards");
  return `${place} · ${players}`;
}

export type EnvironmentGrouping = "board" | "players";

export function environmentAxis(
  rows: EnvironmentCellDTO[],
  grouping: EnvironmentGrouping,
  descriptions: Record<string, string>,
): HeatmapAxis {
  const boardCounts = new Map<string, Set<number>>();
  const twistCounts = new Map<string, Set<number>>();
  for (const r of rows) {
    if (r.racer_count === null || r.board === null) continue;
    const target = r.twist === null ? boardCounts : twistCounts;
    const name = environmentName(r);
    target.set(name, (target.get(name) ?? new Set<number>()).add(r.racer_count));
  }
  const boards = [...boardCounts.keys()].sort((a, b) => {
    const ia = PLAIN_BOARD_ORDER.indexOf(a);
    const ib = PLAIN_BOARD_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  const twists = [...twistCounts.keys()].sort((a, b) =>
    a === LAST_TWIST_GROUP ? 1 : b === LAST_TWIST_GROUP ? -1 : a.localeCompare(b),
  );
  const countsOf = (name: string) => boardCounts.get(name) ?? twistCounts.get(name) ?? new Set<number>();
  const allCounts = [...new Set(rows.flatMap((r) => (r.racer_count === null ? [] : [r.racer_count])))].sort(
    (a, b) => a - b,
  );

  const keys: (string | null)[] = [];
  const labels: string[] = [];
  const groupNames: string[] = [];
  const accent: boolean[] = [];
  const addGap = () => {
    keys.push(null);
    labels.push("");
    groupNames.push("");
    accent.push(false);
  };
  const addColumn = (key: string, label: string, isCard: boolean) => {
    keys.push(key);
    labels.push(label);
    accent.push(isCard);
    groupNames.push("");
  };
  const nameGroup = (start: number, name: string) => {
    groupNames[Math.floor((start + keys.length - 1) / 2)] = name;
  };

  if (grouping === "players") {
    const blocks: (number | null)[] = [...allCounts, null];
    for (const count of blocks) {
      if (keys.length > 0) addGap();
      const blockStart = keys.length;
      const names = [...boards, ...twists].filter((name) => count === null || countsOf(name).has(count));
      names.forEach((name, i) => {
        if (i > 0 && twists.includes(name) && !twists.includes(names[i - 1])) addGap();
        addColumn(environmentKey(count, name), displayName(name), twists.includes(name));
      });
      if (count !== null) addColumn(environmentKey(count, ALL), TOTAL_LABEL, false);
      nameGroup(blockStart, count === null ? "All player counts" : `${count} players`);
    }
    return {
      keys,
      labels,
      stagger: true,
      accent,
      descriptions,
      groups: [{ labels: groupNames, fontSize: 14, offset: 6 }],
    };
  }

  const addGroup = (name: string, counts: number[], display: string) => {
    if (keys.length > 0) addGap();
    const start = keys.length;
    for (const count of counts) addColumn(environmentKey(count, name), String(count), false);
    if (name !== ALL) addColumn(environmentKey(null, name), TOTAL_LABEL, false);
    nameGroup(start, display);
  };
  for (const board of boards) addGroup(board, [...countsOf(board)].sort((a, b) => a - b), breakWords(displayName(board)));
  const boardsEnd = keys.length - 1;
  if (twists.length > 0 && keys.length > 0) addGap();
  const twistStart = keys.length + 1;
  for (const twist of twists) addGroup(twist, [...countsOf(twist)].sort((a, b) => a - b), breakWords(displayName(twist)));
  const twistEnd = keys.length - 1;
  addGap();
  const allStart = keys.length + 1;
  addGroup(ALL, allCounts, "All boards");
  const sectionNames = keys.map(() => "");
  if (boards.length > 0) sectionNames[Math.floor(boardsEnd / 2)] = "Boards";
  const twistSection = Math.floor((twistStart + twistEnd) / 2);
  if (twists.length > 0) sectionNames[twistSection] = "Twisty Twirl: twist cards";
  return {
    keys,
    labels,
    stagger: false,
    descriptions,
    groups: [
      {
        labels: groupNames,
        fontSize: 12,
        offset: 20,
        accentFrom: twists.length > 0 ? twistStart : undefined,
        accentTo: twists.length > 0 ? allStart - 1 : undefined,
      },
      {
        labels: sectionNames,
        fontSize: 14,
        offset: 80,
        accentFrom: twists.length > 0 ? twistSection : undefined,
        accentTo: twists.length > 0 ? twistSection : undefined,
      },
    ],
  };
}

export function environmentCells(
  rows: EnvironmentCellDTO[],
  usePercent: boolean,
  adjusted: boolean,
): HeatmapCell[] {
  return rows.map((r) => ({
    x: environmentKey(r.racer_count, environmentName(r)),
    y: r.racer_name,
    value: adjusted
      ? usePercent
        ? r.adjusted_relative_shift
        : r.adjusted_absolute_shift
      : usePercent
        ? r.relative_shift
        : r.absolute_shift,
    tip: `<b>${displayName(r.racer_name)}</b><br/>${environmentTitle(r)}<br/>raw ${signedPercent(r.relative_shift)} · env average ${signedPercent(r.env_mean_relative_shift)}<br/>adjusted ${signedPercent(r.adjusted_relative_shift)}<br/>${r.games_count.toLocaleString()} games`,
  }));
}

export function sortedNames(names: string[]): string[] {
  return [...new Set(names)].sort();
}
