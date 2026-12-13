import type { BoardMatchupCellDTO, EnvironmentCellDTO, MatchupCellDTO, RacerStatRowDTO } from "../../types/api";
import { displayName } from "../../utils/names";

const MIN_MATCHUP_GAMES = 100;
const MIN_ENVIRONMENT_GAMES = 200;
const MIN_BOARD_MATCHUP_GAMES = 150;
const NOISE_STANDARD_ERRORS = 2;

export type ConditionGroupId = "board" | "twist" | "opponents" | "boardOpponent";

export interface ConditionLine {
  key: string;
  name: string;
  /** Small grey text after the name, e.g. the board of a board × opponent line. */
  detail: string | null;
  /** Theme-adjusted racer colour; null for boards and cards. */
  ink: string | null;
  raw: number;
  adjusted: number;
  games: number;
  /** The adjusted shift is within two standard errors of zero, so it could be chance. */
  noisy: boolean;
  title: string;
}

export interface ConditionGroup {
  id: ConditionGroupId;
  label: string;
  showAllLabel: string;
  explanation: string;
  /** Lines shown per side on the card. */
  perSide: number;
  /** Every candidate, best adjusted shift first. */
  lines: ConditionLine[];
}

export interface ConditionGroups {
  /** Groups of the best and worst conditions card. */
  card: ConditionGroup[];
  boardOpponent: ConditionGroup;
}

export const signedShift = (v: number): string => {
  const whole = Math.round(v * 100);
  if (whole === 0) return "0%";
  return `${whole > 0 ? "+" : "−"}${Math.abs(whole)}%`;
};

/** Best first, then worst first; a row is never in both groups. */
export function extremes<T>(sorted: T[], count: number): { best: T[]; worst: T[] } {
  return {
    best: sorted.slice(0, count),
    worst: sorted.slice(Math.max(count, sorted.length - count)).reverse(),
  };
}

const bestFirst = (a: ConditionLine, b: ConditionLine): number => b.adjusted - a.adjusted;

function environmentLines(
  racerName: string,
  rows: EnvironmentCellDTO[],
  keep: (r: EnvironmentCellDTO) => boolean,
): ConditionLine[] {
  return rows
    .filter(
      (r) => r.racer_name === racerName && r.racer_count === null && keep(r) && r.games_count >= MIN_ENVIRONMENT_GAMES,
    )
    .map((r): ConditionLine => {
      const name = displayName(r.twist ?? r.board ?? "");
      return {
        key: `env|${r.twist ?? r.board}`,
        name,
        detail: null,
        ink: null,
        raw: r.relative_shift,
        adjusted: r.adjusted_relative_shift,
        games: r.games_count,
        noisy: false,
        title: `${name}: ${r.games_count.toLocaleString()} games\nAverage VP ${r.cond_avg_vp.toFixed(2)} here vs ${r.racer_global_avg_vp.toFixed(2)} overall`,
      };
    })
    .sort(bestFirst);
}

function opponentLines(racerName: string, rows: MatchupCellDTO[], inks: Map<string, string>, fallbackInk: string): ConditionLine[] {
  return rows
    .filter((r) => r.racer_name === racerName && r.games_together >= MIN_MATCHUP_GAMES)
    .map((r): ConditionLine => {
      const name = displayName(r.opponent_name);
      return {
        key: `opp|${r.opponent_name}`,
        name,
        detail: null,
        ink: inks.get(r.opponent_name) ?? fallbackInk,
        raw: r.percentage_shift,
        adjusted: r.adjusted_percentage_shift,
        games: r.games_together,
        noisy: false,
        title: `${name}: ${r.games_together.toLocaleString()} races together\nAverage VP ${r.avg_vp_with_opponent.toFixed(2)} with ${name} vs ${r.my_global_avg.toFixed(2)} overall`,
      };
    })
    .sort(bestFirst);
}

function boardOpponentLines(
  racerName: string,
  rows: BoardMatchupCellDTO[],
  inks: Map<string, string>,
  fallbackInk: string,
): ConditionLine[] {
  return rows
    .filter((r) => r.racer_name === racerName && r.games_count >= MIN_BOARD_MATCHUP_GAMES)
    .map((r): ConditionLine => {
      const opponent = displayName(r.opponent_name);
      const board = displayName(r.board);
      const noisy = Math.abs(r.adjusted_relative_shift) < NOISE_STANDARD_ERRORS * r.std_error;
      return {
        key: `bo|${r.board}|${r.opponent_name}`,
        name: opponent,
        detail: board,
        ink: inks.get(r.opponent_name) ?? fallbackInk,
        raw: r.relative_shift,
        adjusted: r.adjusted_relative_shift,
        games: r.games_count,
        noisy,
        title: `${opponent} on ${board}: ${r.games_count.toLocaleString()} races${noisy ? "\nCould be chance" : ""}`,
      };
    })
    .sort(bestFirst);
}

/** A plain row of the conditions card without a ranking or popup; `raw` null shows a dash. */
export interface StatRow {
  key: string;
  name: string;
  raw: number | null;
  adjusted: number;
  title: string;
}

export interface StatGroup {
  label: string;
  rows: StatRow[];
}

/** The player-count and going-first rows of one racer; groups without data are left out. */
export function buildStatGroups(
  racerName: string,
  environments: EnvironmentCellDTO[],
  racerStats: RacerStatRowDTO[],
): StatGroup[] {
  const counts = environments
    .filter((r) => r.racer_name === racerName && r.board === null && r.twist === null && r.racer_count !== null)
    .sort((a, b) => (a.racer_count ?? 0) - (b.racer_count ?? 0))
    .map(
      (r): StatRow => ({
        key: `players|${r.racer_count}`,
        name: `${r.racer_count} players`,
        raw: r.relative_shift,
        adjusted: r.adjusted_relative_shift,
        title: `${r.games_count.toLocaleString()} races with ${r.racer_count} players`,
      }),
    );
  const seatLift = racerStats.find((r) => r.racer_name === racerName)?.seat_lift ?? null;
  const groups: StatGroup[] = [];
  if (counts.length > 0) groups.push({ label: "Player count", rows: counts });
  if (seatLift !== null) {
    groups.push({
      label: "Going first",
      rows: [
        {
          key: "seat",
          name: "First vs last seat",
          raw: null,
          adjusted: seatLift,
          title: "VP gained from the first seat instead of the last, beyond what every racer gains",
        },
      ],
    });
  }
  return groups;
}

interface ConditionInputs {
  racerName: string;
  matchups: MatchupCellDTO[];
  environments: EnvironmentCellDTO[];
  boardMatchups: BoardMatchupCellDTO[];
  /** Theme-adjusted colour per racer. */
  inks: Map<string, string>;
  fallbackInk: string;
}

/** The ranked candidate lines of every condition group for one racer. */
export function buildConditionGroups(inputs: ConditionInputs): ConditionGroups {
  const { racerName, matchups, environments, boardMatchups, inks, fallbackInk } = inputs;
  return {
    card: [
      {
        id: "board",
        label: "Board",
        showAllLabel: "Show all boards",
        explanation:
          "Raw: how much this racer's VP changes on this board. Adjusted: the same minus the change every racer sees, so it shows what is special about this racer. Ranked by adjusted; boards need ≥200 races.",
        perSide: 1,
        lines: environmentLines(racerName, environments, (r) => r.twist === null && r.board !== null),
      },
      {
        id: "twist",
        label: "Twist card",
        showAllLabel: "Show all twist cards",
        explanation:
          "Raw: how much this racer's VP changes with this twist card drawn. Adjusted: the same minus the change every racer sees. Ranked by adjusted; cards need ≥200 races.",
        perSide: 1,
        lines: environmentLines(racerName, environments, (r) => r.twist !== null),
      },
      {
        id: "opponents",
        label: "Opponents",
        showAllLabel: "Show all opponents",
        explanation:
          "Raw: how much this racer's VP changes when the opponent is in the race. Adjusted: the same minus the change every racer sees. Ranked by adjusted; opponents need ≥100 shared races.",
        perSide: 3,
        lines: opponentLines(racerName, matchups, inks, fallbackInk),
      },
    ],
    boardOpponent: {
      id: "boardOpponent",
      label: "Board × opponent",
      showAllLabel: "Show all board and opponent combinations",
      explanation:
        "Raw: how much this racer's VP changes with this opponent on this board. Adjusted: the same minus the change every racer sees with this opponent on this board. Greyed rows could be chance. Needs ≥150 races.",
      perSide: 2,
      lines: boardOpponentLines(racerName, boardMatchups, inks, fallbackInk),
    },
  };
}
