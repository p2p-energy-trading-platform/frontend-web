import type { IChartApi, ISeriesApi } from 'lightweight-charts';
import {
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  createChart,
} from 'lightweight-charts';
import { useEffect, useRef, useState } from 'react';

import type { ChartCandle } from '#/features/market/candles';

interface TooltipData {
  left: number;
  top: number;
  time: number;
}

export function MarketChart({ candles }: { candles: Array<ChartCandle> }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const priceRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const fitted = useRef(false);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const styles = getComputedStyle(document.documentElement);
    const token = (name: string) => styles.getPropertyValue(name).trim();

    const text = token('--text-tertiary');
    const accent = token('--action-accent');
    const danger = token('--action-danger');

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 390,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: text,
      },
      grid: {
        vertLines: { color: 'rgba(128,128,128,0.1)' },
        horzLines: { color: 'rgba(128,128,128,0.1)' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const price = chart.addSeries(CandlestickSeries, {
      upColor: accent,
      downColor: danger,
      borderVisible: false,
      wickUpColor: accent,
      wickDownColor: danger,
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
    });

    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      color: 'rgba(128,128,128,0.4)',
      lastValueVisible: false,
      priceLineVisible: false,
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    chart.priceScale('right').applyOptions({
      scaleMargins: { top: 0.1, bottom: 0.25 },
    });

    chartRef.current = chart;
    priceRef.current = price;
    volumeRef.current = volume;
    fitted.current = false;

    chart.subscribeCrosshairMove((param) => {
      if (
        typeof param.time !== 'number' ||
        !param.point ||
        !param.seriesData.has(price)
      ) {
        setTooltip(null);
        return;
      }

      setTooltip({
        time: param.time,
        left: Math.max(
          0,
          Math.min(param.point.x + 14, container.clientWidth - 210),
        ),
        top: Math.max(param.point.y - 70, 8),
      });
    });

    const observer = new ResizeObserver(([entry]) => {
      chart.applyOptions({ width: entry.contentRect.width });
    });

    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      priceRef.current = null;
      volumeRef.current = null;
    };
  }, []);

  useEffect(() => {
    priceRef.current?.setData(candles);

    volumeRef.current?.setData(
      candles.map((candle) => ({
        time: candle.time,
        value: candle.volumeKwh,
      })),
    );

    if (!fitted.current && candles.length > 0) {
      chartRef.current?.timeScale().fitContent();
      fitted.current = true;
    }
  }, [candles]);

  const hovered = candles.find((candle) => candle.time === tooltip?.time);

  return (
    <div className="relative min-h-97.5 w-full">
      <div ref={containerRef} />

      {tooltip && hovered && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-border-default bg-card/95 px-3 py-2 text-xs leading-5 text-text-secondary shadow-lg backdrop-blur"
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          <strong>
            {new Date(tooltip.time * 1000).toLocaleString('en-GB', {
              timeZone: 'UTC',
            })}{' '}
            UTC
          </strong>
          <div>
            O {hovered.open.toFixed(2)} H {hovered.high.toFixed(2)}
          </div>
          <div>
            L {hovered.low.toFixed(2)} C {hovered.close.toFixed(2)}
          </div>
          <div>Volume: {hovered.volumeKwh.toFixed(3)} kWh</div>
        </div>
      )}
    </div>
  );
}
