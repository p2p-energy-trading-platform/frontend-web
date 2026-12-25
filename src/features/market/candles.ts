import type { CandlestickData, UTCTimestamp } from 'lightweight-charts';

import type { Candle, MarketInterval } from './api';

export const VISIBLE_CANDLE_COUNT = 72;

export interface ChartCandle extends CandlestickData<UTCTimestamp> {
  volumeKwh: number;
}

export function mergeCandles(
  current: ReadonlyArray<Candle>,
  incoming: ReadonlyArray<Candle>,
  interval: MarketInterval,
): Array<Candle> {
  const merged = new Map<number, Candle>();

  for (const candle of [...current, ...incoming]) {
    if (candle.interval !== interval) continue;

    const key = Date.parse(candle.openTime);
    const existing = merged.get(key);

    if (!existing || candle.revision > existing.revision) {
      merged.set(key, candle);
    }
  }

  return [...merged.values()]
    .sort((a, b) => Date.parse(a.openTime) - Date.parse(b.openTime))
    .slice(-VISIBLE_CANDLE_COUNT);
}

export function toChartCandles(
  candles: ReadonlyArray<Candle>,
): Array<ChartCandle> {
  return candles.map((candle) => ({
    time: (Date.parse(candle.openTime) / 1000) as UTCTimestamp,
    open: candle.open / 100,
    high: candle.high / 100,
    low: candle.low / 100,
    close: candle.close / 100,
    volumeKwh: candle.volumeWh / 1000,
  }));
}
