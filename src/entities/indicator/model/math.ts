/** One computed value, aligned on a candle time (Unix seconds). */
export interface IndicatorPoint {
  readonly time: number;
  readonly value: number;
}

interface Bar {
  readonly time: number;
  readonly close: number;
}

/*
 * Classic technical indicators on candle closes. Each function returns one
 * point per candle once enough history exists (no padding, no invented
 * values before the warm-up).
 */

/** Simple moving average of the last `period` closes. */
export function sma(bars: readonly Bar[], period: number): IndicatorPoint[] {
  const points: IndicatorPoint[] = [];
  let sum = 0;
  bars.forEach((bar, index) => {
    sum += bar.close;
    const leaving = bars[index - period];
    if (leaving) sum -= leaving.close;
    if (index >= period - 1)
      points.push({ time: bar.time, value: sum / period });
  });
  return points;
}

/** Exponential moving average, seeded with the SMA of the first period. */
export function ema(bars: readonly Bar[], period: number): IndicatorPoint[] {
  const points: IndicatorPoint[] = [];
  const alpha = 2 / (period + 1);
  let value = 0;
  bars.forEach((bar, index) => {
    if (index < period - 1) {
      value += bar.close;
      return;
    }
    value =
      index === period - 1
        ? (value + bar.close) / period
        : bar.close * alpha + value * (1 - alpha);
    points.push({ time: bar.time, value });
  });
  return points;
}

export interface BollingerBands {
  readonly middle: IndicatorPoint[];
  readonly upper: IndicatorPoint[];
  readonly lower: IndicatorPoint[];
}

/** SMA ± `deviations` population standard deviations of the closes. */
export function bollinger(
  bars: readonly Bar[],
  period: number,
  deviations: number
): BollingerBands {
  const bands: BollingerBands = { middle: [], upper: [], lower: [] };
  let sum = 0;
  let squares = 0;
  bars.forEach((bar, index) => {
    sum += bar.close;
    squares += bar.close * bar.close;
    const leaving = bars[index - period];
    if (leaving) {
      sum -= leaving.close;
      squares -= leaving.close * leaving.close;
    }
    if (index < period - 1) return;
    const mean = sum / period;
    // Rounding can push the variance a hair below zero on flat prices.
    const spread =
      deviations * Math.sqrt(Math.max(0, squares / period - mean * mean));
    bands.middle.push({ time: bar.time, value: mean });
    bands.upper.push({ time: bar.time, value: mean + spread });
    bands.lower.push({ time: bar.time, value: mean - spread });
  });
  return bands;
}

/** Wilder's relative strength index (0–100). */
export function rsi(bars: readonly Bar[], period: number): IndicatorPoint[] {
  const points: IndicatorPoint[] = [];
  let gain = 0;
  let loss = 0;
  for (let index = 1; index < bars.length; index += 1) {
    const bar = bars[index];
    const previous = bars[index - 1];
    if (!bar || !previous) continue;
    const change = bar.close - previous.close;
    const up = Math.max(change, 0);
    const down = Math.max(-change, 0);
    if (index <= period) {
      gain += up / period;
      loss += down / period;
      if (index < period) continue;
    } else {
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
    }
    const value =
      loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
    points.push({ time: bar.time, value });
  }
  return points;
}
