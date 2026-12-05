'use client';

import {
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';

import type { Candle } from '@/entities/dataset';

import type { PriceMarker } from '../model/price-markers';
import type { RenderedIndicator } from '../model/use-price-indicators';
import {
  candleBar,
  type CandlestickChart,
  createCandlestickChart,
  markerShape,
  volumeBar,
} from './candlestick-chart';

export interface PriceChartCanvasProps {
  readonly candles: readonly Candle[];
  readonly markers: readonly PriceMarker[];
  /** Visible span in seconds ending on the last candle; null shows all. */
  readonly spanSeconds: number | null;
  /** Candle under the crosshair (null when the pointer leaves). */
  readonly onHover: (candle: Candle | null) => void;
  /** Candle picked with the keyboard: the crosshair moves onto it. */
  readonly focusTime?: number | null | undefined;
  /** Indicator layers: price overlays, or one pane each below the chart. */
  readonly indicators?: readonly RenderedIndicator[] | undefined;
}

/** Height of each indicator pane under the candles, in pixels. */
const INDICATOR_PANE_HEIGHT = 76;
const NO_INDICATORS: readonly RenderedIndicator[] = [];

/**
 * Replaces the indicator series: they are few and change only when a layer
 * is edited, while the candles and volume series stay untouched.
 */
function drawIndicators(
  chart: IChartApi,
  previous: readonly ISeriesApi<'Line'>[],
  indicators: readonly RenderedIndicator[]
): ISeriesApi<'Line'>[] {
  for (const series of previous) chart.removeSeries(series);
  for (let pane = chart.panes().length - 1; pane >= 1; pane -= 1)
    chart.removePane(pane);
  const drawn: ISeriesApi<'Line'>[] = [];
  let separate = 0;
  for (const indicator of indicators) {
    const pane = indicator.pane === 'price' ? 0 : (separate += 1);
    for (const line of indicator.lines) {
      const series = chart.addSeries(
        LineSeries,
        {
          color: indicator.color,
          lineWidth: line.secondary ? 1 : indicator.lineWidth,
          lineStyle:
            indicator.lineStyle === 'dashed' || line.secondary
              ? LineStyle.Dashed
              : LineStyle.Solid,
          priceLineVisible: false,
          lastValueVisible: !line.secondary,
          crosshairMarkerVisible: !line.secondary,
        },
        pane
      );
      series.setData(
        line.points.map((point) => ({
          time: point.time as UTCTimestamp,
          value: point.value,
        }))
      );
      drawn.push(series);
    }
    if (pane > 0) chart.panes()[pane]?.setHeight(INDICATOR_PANE_HEIGHT);
  }
  return drawn;
}

function showSpan(
  chart: IChartApi,
  candles: readonly Candle[],
  spanSeconds: number | null
) {
  const last = candles[candles.length - 1];
  const first = candles[0];
  if (!last || !first) return;
  if (spanSeconds === null || last.time - spanSeconds <= first.time) {
    chart.timeScale().fitContent();
    return;
  }
  chart.timeScale().setVisibleRange({
    from: (last.time - spanSeconds) as UTCTimestamp,
    to: last.time as UTCTimestamp,
  });
}

/** Scrolls the visible window, keeping its width, so `time` shows. */
function keepInView(chart: IChartApi, time: number) {
  const range = chart.timeScale().getVisibleRange();
  if (!range) return;
  const from = Number(range.from);
  const to = Number(range.to);
  if (time >= from && time <= to) return;
  const width = to - from;
  const start = time < from ? time : time - width;
  chart.timeScale().setVisibleRange({
    from: start as UTCTimestamp,
    to: (start + width) as UTCTimestamp,
  });
}

/**
 * Candlesticks with volume and trade markers over the whole run. Browser
 * only: load it through `next/dynamic` with `ssr: false`.
 */
export function PriceChartCanvas({
  candles,
  markers,
  spanSeconds,
  onHover,
  focusTime = null,
  indicators = NO_INDICATORS,
}: PriceChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<CandlestickChart | null>(null);
  const indicatorSeries = useRef<{
    readonly chart: IChartApi;
    readonly series: ISeriesApi<'Line'>[];
  } | null>(null);
  const hoverRef = useRef(onHover);
  const dataRef = useRef({ candles, markers, spanSeconds });

  useEffect(() => {
    hoverRef.current = onHover;
    dataRef.current = { candles, markers, spanSeconds };
  });

  // Chart instance: created once, destroyed on unmount.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const handle = createCandlestickChart(container, {
      onRetheme: ({ volume, markers: plugin, palette }) => {
        const { candles: data, markers: marks } = dataRef.current;
        volume.setData(data.map((candle) => volumeBar(candle, palette())));
        plugin.setMarkers(marks.map((mark) => markerShape(mark, palette())));
      },
      // "Tout" would otherwise fit a zero-width chart.
      onSized: ({ chart }) =>
        showSpan(chart, dataRef.current.candles, dataRef.current.spanSeconds),
    });
    chartRef.current = handle;

    const byTime = new Map<number, Candle>();
    const handleCrosshair = (param: { time?: Time | undefined }) => {
      if (byTime.size !== dataRef.current.candles.length) {
        byTime.clear();
        for (const candle of dataRef.current.candles)
          byTime.set(candle.time, candle);
      }
      const time = typeof param.time === 'number' ? param.time : null;
      hoverRef.current(time === null ? null : (byTime.get(time) ?? null));
    };
    handle.chart.subscribeCrosshairMove(handleCrosshair);

    return () => {
      handle.chart.unsubscribeCrosshairMove(handleCrosshair);
      handle.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handle = chartRef.current;
    if (!handle) return;
    const palette = handle.palette();
    handle.candles.setData(candles.map(candleBar));
    handle.volume.setData(candles.map((candle) => volumeBar(candle, palette)));
    handle.markers.setMarkers(
      markers.map((marker) => markerShape(marker, palette))
    );
  }, [candles, markers]);

  useEffect(() => {
    const handle = chartRef.current;
    if (handle) showSpan(handle.chart, candles, spanSeconds);
  }, [candles, spanSeconds]);

  useEffect(() => {
    const handle = chartRef.current;
    if (!handle) return;
    // Series of a chart disposed meanwhile (StrictMode remount) are gone.
    const previous =
      indicatorSeries.current?.chart === handle.chart
        ? indicatorSeries.current.series
        : [];
    indicatorSeries.current = {
      chart: handle.chart,
      series: drawIndicators(handle.chart, previous, indicators),
    };
  }, [indicators]);

  useEffect(() => {
    const handle = chartRef.current;
    if (!handle) return;
    const candle =
      focusTime === null
        ? undefined
        : candles.find((item) => item.time === focusTime);
    if (!candle) {
      handle.chart.clearCrosshairPosition();
      return;
    }
    keepInView(handle.chart, candle.time);
    handle.chart.setCrosshairPosition(
      candle.close,
      candle.time as UTCTimestamp,
      handle.candles
    );
  }, [candles, focusTime]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 font-mono"
    />
  );
}
