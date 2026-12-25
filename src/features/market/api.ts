import { z } from 'zod';

import type { Timeframe } from '#/components/trade/types';
import { apiRequest } from '#/lib/api-client';

export const intervalSchema = z.enum(['1m', '5m', '15m', '1h', '4h', '1d']);

export type MarketInterval = z.infer<typeof intervalSchema>;

export const timeframeIntervals: Record<Timeframe, MarketInterval> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1H': '1h',
  '4H': '4h',
  '1D': '1d',
};

export const candleSchema = z
  .strictObject({
    interval: intervalSchema,
    openTime: z.iso.datetime(),
    closeTime: z.iso.datetime(),
    open: z.int().positive(),
    high: z.int().positive(),
    low: z.int().positive(),
    close: z.int().positive(),
    volumeWh: z.int().positive(),
    tradeCount: z.int().positive(),
    revision: z.int().positive(),
    isClosed: z.boolean(),
  })
  .refine(
    (candle) => Date.parse(candle.openTime) < Date.parse(candle.closeTime),
    'Invalid candle time range',
  );

const candlePageSchema = z.strictObject({
  candles: z.array(candleSchema),
  nextTo: z.iso.datetime().optional(),
});

export type Candle = z.infer<typeof candleSchema>;
export type CandlePage = z.infer<typeof candlePageSchema>;

export interface CandleQuery {
  interval: MarketInterval;
  from?: string;
  to?: string;
  limit?: number;
}

export async function getCandles(
  { interval, from, to, limit = 72 }: CandleQuery,
  signal?: AbortSignal,
): Promise<CandlePage> {
  const query = new URLSearchParams({
    interval,
    limit: String(limit),
  });

  if (from) query.set('from', from);
  if (to) query.set('to', to);

  const response = await apiRequest<unknown>(
    `/api/v1/market/candles?${query}`,
    { signal },
  );

  const page = candlePageSchema.parse(response);

  if (page.candles.some((candle) => candle.interval !== interval)) {
    throw new Error('Unexpected candle interval');
  }

  return page;
}
