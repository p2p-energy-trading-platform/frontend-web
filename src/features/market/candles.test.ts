import { describe, expect, it } from 'vitest';

import type { Candle } from './api';
import { mergeCandles, toChartCandles } from './candles';

const candle: Candle = {
  interval: '5m',
  openTime: '2026-12-20T10:15:00Z',
  closeTime: '2026-12-20T10:20:00Z',
  open: 4600,
  high: 4600,
  low: 4600,
  close: 4600,
  volumeWh: 2000,
  tradeCount: 1,
  revision: 4,
  isClosed: true,
};

describe('market candles', () => {
  it('preserves live revision 5 when REST revision 4 arrives later', () => {
    const live = { ...candle, revision: 5, high: 4800 };

    expect(mergeCandles([live], [candle], '5m')).toEqual([live]);
  });

  it('applies a newer correction to an existing candle', () => {
    const correction = {
      ...candle,
      openTime: '2026-12-20T10:15:00.000Z',
      revision: 5,
      volumeWh: 3000,
    };

    expect(mergeCandles([candle], [correction], '5m')).toEqual([correction]);
  });

  it('ignores candles from another timeframe', () => {
    const other: Candle = { ...candle, interval: '15m' };

    expect(mergeCandles([candle], [other], '5m')).toEqual([candle]);
  });

  it('converts minor units, Wh and UTC timestamps exactly once', () => {
    expect(toChartCandles([candle])).toEqual([
      {
        time: Date.parse(candle.openTime) / 1000,
        open: 46,
        high: 46,
        low: 46,
        close: 46,
        volumeKwh: 2,
      },
    ]);
  });
});
