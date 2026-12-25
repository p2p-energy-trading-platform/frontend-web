import type * as MarketApi from './api';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Timeframe } from '#/components/trade/types';
import type { TopicListener, TopicMessage } from '#/lib/realtime/client';
import { getCandles } from './api';
import type { Candle, CandlePage } from './api';
import { useMarketCandles } from './hooks';

vi.mock('#/env', () => ({
  env: { VITE_API_BASE_URL: 'http://api.test' },
}));

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof MarketApi>()),
  getCandles: vi.fn(),
}));

const subscriptions = new Map<string, TopicListener>();

vi.mock('#/lib/realtime', () => ({
  getRealtimeClient: () => ({
    subscribe(topic: string, listener: TopicListener) {
      subscriptions.set(topic, listener);
      return () => subscriptions.delete(topic);
    },
  }),
}));

const fetchCandles = vi.mocked(getCandles);
const TOPIC = 'market.candles.5m';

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

function deferredPage() {
  let resolve!: (page: CandlePage) => void;
  const promise = new Promise<CandlePage>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function send(message: TopicMessage) {
  act(() => subscriptions.get(TOPIC)?.(message));
}

describe('useMarketCandles', () => {
  beforeEach(() => {
    subscriptions.clear();
    fetchCandles.mockReset();
    fetchCandles.mockResolvedValue({ candles: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps a newer live revision over delayed REST history', async () => {
    const pending = deferredPage();
    fetchCandles.mockReturnValueOnce(pending.promise);

    const { result } = renderHook(() => useMarketCandles('5m'));

    send({
      kind: 'event',
      event: 'candle',
      payload: { ...candle, revision: 5, volumeWh: 3000 },
    });

    await act(async () => {
      pending.resolve({ candles: [candle] });
    });

    expect(result.current.candles[0]?.volumeKwh).toBe(3);
  });

  it('cancels old requests and subscriptions on timeframe changes', async () => {
    const pending = deferredPage();
    fetchCandles.mockReturnValueOnce(pending.promise);

    const { result, rerender } = renderHook(
      ({ timeframe }: { timeframe: Timeframe }) => useMarketCandles(timeframe),
      { initialProps: { timeframe: '5m' as Timeframe } },
    );

    const oldSignal = fetchCandles.mock.calls[0]?.[1];
    const oldListener = subscriptions.get(TOPIC);

    rerender({ timeframe: '1H' });

    expect(oldSignal?.aborted).toBe(true);
    expect(subscriptions.has(TOPIC)).toBe(false);
    expect(subscriptions.has('market.candles.1h')).toBe(true);

    await act(async () => {
      pending.resolve({ candles: [candle] });
      oldListener?.({ kind: 'event', event: 'candle', payload: candle });
    });

    expect(result.current.candles).toEqual([]);
  });

  it('resyncs on subscription, interruption recovery and tab return', async () => {
    const { result } = renderHook(() => useMarketCandles('5m'));

    await waitFor(() => expect(result.current.loading).toBe(false));

    send({ kind: 'subscribed' });
    await waitFor(() => expect(fetchCandles).toHaveBeenCalledTimes(2));

    send({
      kind: 'event',
      event: 'stream-state',
      payload: { state: 'interrupted' },
    });

    expect(result.current.stale).toBe(true);

    send({
      kind: 'event',
      event: 'stream-state',
      payload: { state: 'live' },
    });

    await waitFor(() => expect(fetchCandles).toHaveBeenCalledTimes(3));
    expect(result.current.stale).toBe(false);

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(fetchCandles).toHaveBeenCalledTimes(4));
  });

  it('reports failed history requests and recovers on retry', async () => {
    fetchCandles.mockRejectedValueOnce(new Error('Unavailable'));

    const { result } = renderHook(() => useMarketCandles('5m'));

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.candles).toEqual([]);

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.error).toBeNull());
    expect(result.current.candles).toEqual([]);
  });
});

it('corrects an older visible candle without replacing newer candles', async () => {
  const newer: Candle = {
    ...candle,
    openTime: '2026-12-20T10:20:00Z',
    closeTime: '2026-12-20T10:25:00Z',
    volumeWh: 5000,
  };

  fetchCandles.mockResolvedValue({ candles: [candle, newer] });

  const { result } = renderHook(() => useMarketCandles('5m'));

  await waitFor(() => {
    expect(result.current.candles).toHaveLength(2);
  });

  send({
    kind: 'event',
    event: 'candle',
    payload: {
      ...candle,
      revision: 5,
      high: 4900,
      volumeWh: 3000,
    },
  });

  expect(result.current.candles.map((item) => item.volumeKwh)).toEqual([3, 5]);

  expect(result.current.candles[0]?.high).toBe(49);

  // Delayed older revisions must not undo the correction.
  send({
    kind: 'event',
    event: 'candle',
    payload: candle,
  });

  expect(result.current.candles[0]?.volumeKwh).toBe(3);
});
