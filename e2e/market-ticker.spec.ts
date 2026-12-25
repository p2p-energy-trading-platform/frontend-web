import type { WebSocketRoute } from '@playwright/test';
import { expect, test } from './fixtures';

test('renders market candles and handles live stream recovery', async ({
  page,
  api,
}) => {
  api.signIn();

  api.on('POST', '/api/v1/ws/ticket', {
    status: 201,
    body: { ticket: 'market-test-ticket' },
  });

  const sockets: Array<WebSocketRoute> = [];
  let allowLive = true;
  const intervals: Array<string> = [];
  const subscriptions: Array<string> = [];

  api.on('GET', '/api/v1/market/candles', (route) => {
    const interval =
      new URL(route.request().url()).searchParams.get('interval') ?? '';

    intervals.push(interval);

    return {
      body: {
        candles:
          interval === '1h'
            ? [
                {
                  interval: '1h',
                  openTime: '2026-12-20T10:00:00Z',
                  closeTime: '2026-12-20T11:00:00Z',
                  open: 4600,
                  high: 4800,
                  low: 4500,
                  close: 4600,
                  volumeWh: 2000,
                  tradeCount: 3,
                  revision: 4,
                  isClosed: true,
                },
              ]
            : [],
      },
    };
  });

  await page.routeWebSocket(/\/api\/v1\/ws\?/, (socket) => {
    sockets.push(socket);
    socket.onMessage((message) => {
      const request = JSON.parse(String(message));

      if (request.type === 'subscribe') {
        subscriptions.push(request.topic);

        socket.send(
          JSON.stringify({
            type: 'subscribed',
            id: request.id,
            topic: request.topic,
          }),
        );

        if (allowLive && request.topic.startsWith('market.candles.')) {
          socket.send(
            JSON.stringify({
              type: 'event',
              topic: request.topic,
              event: 'stream-state',
              payload: { state: 'live' },
            }),
          );
        }
      }

      if (request.type === 'unsubscribe') {
        socket.send(
          JSON.stringify({
            type: 'unsubscribed',
            id: request.id,
            topic: request.topic,
          }),
        );
      }
    });
  });

  await page.goto('/trade');

  const chart = page.locator('section[data-source="live"]');

  await expect(
    chart.getByText('All delivery slots', {
      exact: false,
    }),
  ).toBeVisible();

  await expect(chart.locator('canvas').first()).toBeVisible();

  await expect(
    chart.getByText('Live', {
      exact: true,
    }),
  ).toBeVisible();

  await expect.poll(() => intervals.includes('1h')).toBe(true);
  await expect
    .poll(() => subscriptions.includes('market.candles.1h'))
    .toBe(true);

  // Simulate a disconnected WebSocket and verify recovery.
  allowLive = false;

  const previousSubscriptions = subscriptions.filter(
    (topic) => topic === 'market.candles.1h',
  ).length;

  const previousRequests = intervals.length;

  sockets[sockets.length - 1].close({ code: 4001 });

  await expect
    .poll(
      () =>
        subscriptions.filter((topic) => topic === 'market.candles.1h').length,
    )
    .toBeGreaterThan(previousSubscriptions);

  await expect(chart.getByText('Stale — refreshing market data')).toBeVisible();

  await expect.poll(() => intervals.length).toBeGreaterThan(previousRequests);

  // Restore the live stream.
  allowLive = true;

  sockets[sockets.length - 1].send(
    JSON.stringify({
      type: 'event',
      topic: 'market.candles.1h',
      event: 'stream-state',
      payload: { state: 'live' },
    }),
  );

  await expect(
    chart.getByText('Live', {
      exact: true,
    }),
  ).toBeVisible();

  for (const [label, interval] of [
    ['1m', '1m'],
    ['5m', '5m'],
    ['15m', '15m'],
    ['4H', '4h'],
    ['1D', '1d'],
  ]) {
    await chart
      .getByRole('button', {
        name: label,
        exact: true,
      })
      .click();

    await expect.poll(() => intervals.includes(interval)).toBe(true);
    await expect
      .poll(() => subscriptions.includes(`market.candles.${interval}`))
      .toBe(true);

    await expect(
      chart.getByText('No executed trade candles for this timeframe.'),
    ).toBeVisible();
  }
});
