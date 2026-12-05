import {
  computeMonthlyReturns,
  type EquityPoint,
  type MonthlyReturn,
  type Trade,
} from '@/entities/backtest';

export interface MonthsSeen {
  readonly months: readonly MonthlyReturn[];
  /** Last month, still running at the cursor; null when it is complete. */
  readonly partial: MonthlyReturn | null;
}

function sameMonth(left: EquityPoint, right: EquityPoint): boolean {
  const a = new Date(left.time * 1_000);
  const b = new Date(right.time * 1_000);
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth()
  );
}

/**
 * Monthly returns of the first `equityCount` equity points (those known at
 * the replay cursor). The last month is partial when the run has a later
 * point in the same month.
 */
export function monthsSeen(
  equity: readonly EquityPoint[],
  equityCount: number
): MonthsSeen {
  const seen = equity.slice(0, equityCount);
  const months = computeMonthlyReturns(seen);
  const last = seen.at(-1);
  const next = equity[seen.length];
  const running = last && next && sameMonth(last, next) ? months.at(-1) : null;
  return { months, partial: running ?? null };
}

/** Returns (%) of the trades closed at or before `time`. */
export function closedReturnsAt(
  trades: readonly Trade[],
  time: number
): number[] {
  return trades.flatMap((trade) =>
    trade.exitTime !== null && trade.exitTime <= time && trade.pnlPct !== null
      ? [trade.pnlPct]
      : []
  );
}
