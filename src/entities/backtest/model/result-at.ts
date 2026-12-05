import type { BacktestResult, Trade } from './result';

/**
 * What a finished backtest knew at a given moment, derived from its result
 * only (equity curve and trades): nothing is extrapolated, and nothing after
 * the moment leaks in.
 */
export interface ResultSnapshot {
  /** Unix seconds of the moment. */
  readonly time: number;
  /** Equity points at or before the moment. */
  readonly equityCount: number;
  /** Capital at the moment; null before the first equity point. */
  readonly capital: number | null;
  readonly netProfitUsd: number | null;
  readonly returnPct: number | null;
  /** Worst drawdown reached so far, in % (≤ 0); null without equity. */
  readonly maxDrawdownPct: number | null;
  /** Trades entered at or before the moment. */
  readonly openedTrades: number;
  /** Trades exited at or before the moment. */
  readonly closedTrades: number;
  readonly winningTrades: number;
  readonly losingTrades: number;
  /** Share of closed trades with a known result that won; null when none. */
  readonly winRatePct: number | null;
  /** Trade of the latest entry or exit at or before the moment. */
  readonly latestTradeId: string | null;
}

export interface ResultTimeline {
  readonly at: (time: number) => ResultSnapshot;
  /** A trade entered at or before `time` but not yet exited. */
  readonly isOpenAt: (trade: Trade, time: number) => boolean;
}

/** Number of sorted values ≤ `value`. */
function countAtOrBefore(values: readonly number[], value: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((values[middle] ?? Infinity) <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

function outcome(trade: Trade): number | null {
  return trade.pnlUsd ?? trade.pnlPct;
}

/**
 * Prepares the result for many lookups (a replay asks dozens of times per
 * second): sorted times and running totals, then binary searches.
 */
export function createResultTimeline(result: BacktestResult): ResultTimeline {
  const equityTimes = result.equity.map((point) => point.time);
  const worstDrawdown: number[] = [];
  let worst = 0;
  for (const point of result.equity) {
    worst = Math.min(worst, point.drawdownPct);
    worstDrawdown.push(worst);
  }
  const initialCapital =
    result.metrics.initialCapital ?? result.equity[0]?.equity ?? null;

  const entries = [...result.trades].sort((a, b) => a.entryTime - b.entryTime);
  const entryTimes = entries.map((trade) => trade.entryTime);
  const exits = result.trades
    .filter((trade): trade is Trade & { exitTime: number } => {
      return trade.exitTime !== null;
    })
    .sort((a, b) => a.exitTime - b.exitTime);
  const exitTimes = exits.map((trade) => trade.exitTime);
  const winsAfter: number[] = [];
  const lossesAfter: number[] = [];
  let wins = 0;
  let losses = 0;
  for (const trade of exits) {
    const value = outcome(trade);
    if (value !== null && value > 0) wins += 1;
    if (value !== null && value < 0) losses += 1;
    winsAfter.push(wins);
    lossesAfter.push(losses);
  }

  return {
    isOpenAt: (trade, time) =>
      trade.entryTime <= time &&
      (trade.exitTime === null || trade.exitTime > time),
    at: (time) => {
      const equityCount = countAtOrBefore(equityTimes, time);
      const point = result.equity[equityCount - 1] ?? null;
      const capital = point?.equity ?? null;
      const openedTrades = countAtOrBefore(entryTimes, time);
      const closedTrades = countAtOrBefore(exitTimes, time);
      const winningTrades = winsAfter[closedTrades - 1] ?? 0;
      const losingTrades = lossesAfter[closedTrades - 1] ?? 0;
      const decided = winningTrades + losingTrades;
      const lastEntry = entries[openedTrades - 1];
      const lastExit = exits[closedTrades - 1];
      const latest =
        lastExit && (!lastEntry || lastExit.exitTime >= lastEntry.entryTime)
          ? lastExit
          : lastEntry;
      return {
        time,
        equityCount,
        capital,
        netProfitUsd:
          capital !== null && initialCapital !== null
            ? capital - initialCapital
            : null,
        returnPct:
          capital !== null && initialCapital
            ? (capital / initialCapital - 1) * 100
            : null,
        maxDrawdownPct: worstDrawdown[equityCount - 1] ?? null,
        openedTrades,
        closedTrades,
        winningTrades,
        losingTrades,
        winRatePct: decided > 0 ? (winningTrades / decided) * 100 : null,
        latestTradeId: latest?.id ?? null,
      };
    },
  };
}
