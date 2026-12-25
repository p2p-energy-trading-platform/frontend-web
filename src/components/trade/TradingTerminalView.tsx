import { useState } from 'react';

import { cn } from 'cn';
import { useCandles, useMarket, useOrderBook } from '#/hooks/useTrade';

import { MarketChart } from './MarketChart';
import { MarketSummary } from './MarketSummary';
import { OrderBook } from './OrderBook';
import { OrderPanel } from './OrderPanel';
import { timeframes } from './types';
import type { Timeframe } from './types';

export default function TradingTerminalView() {
  const [timeframe, setTimeframe] = useState<Timeframe>('1H');
  const market = useMarket();
  const candles = useCandles(timeframe);
  const book = useOrderBook();

  return (
    <main
      className="mx-auto flex w-full max-w-[1540px] flex-col gap-5 p-4 sm:p-6"
      data-source="mixed"
    >
      <MarketSummary snapshot={market.snapshot} />
      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section
            data-source={candles.source}
            className="overflow-hidden rounded-xl border border-border-subtle bg-card shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-text-primary">
                  Energy Price (LKR/kWh)
                </h2>
                <p className="text-xs text-text-tertiary">
                  All delivery slots · Volume (kWh)
                </p>
              </div>
              <div className="flex rounded-lg bg-bg-elevated p-1">
                {timeframes.map((item) => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={timeframe === item}
                    onClick={() => setTimeframe(item)}
                    className={cn(
                      'rounded-md px-2.5 py-1.5 text-xs font-medium transition',
                      timeframe === item
                        ? 'bg-card text-accent shadow-sm'
                        : 'text-text-tertiary hover:text-text-primary',
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="px-4 py-2 text-xs text-text-secondary"
              role="status"
            >
              {candles.loading
                ? 'Loading history…'
                : candles.stale
                  ? 'Stale — refreshing market data'
                  : 'Live'}
            </div>

            {candles.error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-destructive"
              >
                <span>{candles.error}</span>
                <button
                  type="button"
                  onClick={candles.retry}
                  className="underline"
                >
                  Retry
                </button>
              </div>
            )}

            {candles.candles.length > 0 ? (
              <MarketChart key={timeframe} candles={candles.candles} />
            ) : (
              <div className="flex min-h-97.5 items-center justify-center p-4 text-sm text-text-tertiary">
                {candles.loading
                  ? 'Loading candle history…'
                  : candles.error
                    ? 'Market history unavailable.'
                    : 'No executed trade candles for this timeframe.'}
              </div>
            )}
          </section>
          <OrderBook
            asks={book.asks}
            bids={book.bids}
            spreadLabel={book.spreadLabel}
            priceHeading={book.priceHeading}
            totalHeading={book.totalHeading}
          />
        </div>
        <OrderPanel />
      </div>
    </main>
  );
}
