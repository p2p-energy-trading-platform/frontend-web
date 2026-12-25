import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import type { Timeframe } from '#/components/trade/types';
import { getRealtimeClient } from '#/lib/realtime';
import { useRealtimeStore } from '#/lib/realtime/store';
import { candleSchema, getCandles, timeframeIntervals } from './api';
import type { Candle, MarketInterval } from './api';
import { mergeCandles, toChartCandles, VISIBLE_CANDLE_COUNT } from './candles';

export const MARKET_REFRESH_MS = 30_000;

const streamStateSchema = z.strictObject({
  state: z.enum(['interrupted', 'live']),
});

interface FeedState {
  interval: MarketInterval;
  candles: Array<Candle>;
  loading: boolean;
  error: string | null;
  streamState: 'connecting' | 'live' | 'interrupted';
}

function initialState(interval: MarketInterval): FeedState {
  return {
    interval,
    candles: [],
    loading: true,
    error: null,
    streamState: 'connecting',
  };
}

export function useMarketCandles(timeframe: Timeframe) {
  const interval = timeframeIntervals[timeframe];

  const [feed, setFeed] = useState<FeedState>(() => initialState(interval));
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let snapshot = initialState(interval);
    let controller: AbortController | undefined;
    let queuedRefresh = false;

    function update(patch: Partial<FeedState>) {
      if (!active) return;

      snapshot = { ...snapshot, ...patch };
      setFeed(snapshot);
    }

    function refresh() {
      if (!active) return;

      if (controller) {
        queuedRefresh = true;
        return;
      }

      const request = new AbortController();
      controller = request;

      void getCandles({ interval, limit: VISIBLE_CANDLE_COUNT }, request.signal)
        .then((page) => {
          if (!active || request.signal.aborted) return;

          update({
            candles: mergeCandles(snapshot.candles, page.candles, interval),
            loading: false,
            error: null,
          });
        })
        .catch(() => {
          if (!active || request.signal.aborted) return;

          update({
            loading: false,
            error: 'Unable to load market candle history.',
          });
        })
        .finally(() => {
          controller = undefined;

          if (active && queuedRefresh) {
            queuedRefresh = false;
            refresh();
          }
        });
    }

    refreshRef.current = refresh;
    setFeed(snapshot);

    const unsubscribeState = useRealtimeStore.subscribe(({ state }) => {
      if (state !== 'live' && snapshot.streamState === 'live') {
        update({ streamState: 'interrupted' });
      }
    });

    const unsubscribe = getRealtimeClient()?.subscribe(
      `market.candles.${interval}`,
      (message) => {
        if (!active) return;

        if (message.kind === 'subscribed') {
          update({ streamState: 'connecting' });
          refresh();
          return;
        }

        if (message.kind === 'error') {
          update({ streamState: 'interrupted' });
          return;
        }

        if (message.event === 'stream-state') {
          const parsed = streamStateSchema.safeParse(message.payload);

          if (parsed.success) {
            update({ streamState: parsed.data.state });

            if (parsed.data.state === 'live') {
              refresh();
            }
          }
          return;
        }

        if (message.event === 'candle') {
          const parsed = candleSchema.safeParse(message.payload);

          if (parsed.success && parsed.data.interval === interval) {
            update({
              candles: mergeCandles(snapshot.candles, [parsed.data], interval),
            });
          }
        }
      },
    );

    refresh();

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(onVisible, MARKET_REFRESH_MS);

    return () => {
      active = false;
      controller?.abort();
      unsubscribe?.();
      unsubscribeState();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [interval]);

  const current = feed.interval === interval ? feed : initialState(interval);

  const candles = useMemo(
    () => toChartCandles(current.candles),
    [current.candles],
  );

  return {
    source: 'live' as const,
    candles,
    loading: current.loading,
    error: current.error,
    stale: current.streamState !== 'live' || current.error !== null,
    retry: () => refreshRef.current(),
  };
}
