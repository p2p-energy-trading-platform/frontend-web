// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TopicListener } from '#/lib/realtime/client';
import { toast } from '#/components/ui/toast';
import { notificationKeys } from './hooks';
import { useLiveNotifications } from './live';

const subscriptions = new Map<string, TopicListener>();

vi.mock('#/lib/realtime/use-topic', () => ({
  useRealtimeTopic: (topic: string | undefined, listener: TopicListener) => {
    if (topic) subscriptions.set(topic, listener);
  },
}));

vi.mock('#/components/ui/toast', () => ({
  toast: { add: vi.fn() },
}));

describe('useLiveNotifications', () => {
  let client: QueryClient;
  let invalidate: ReturnType<typeof vi.spyOn>;

  function render() {
    return renderHook(() => useLiveNotifications(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
  }

  function send(message: Parameters<TopicListener>[0]) {
    const listener = subscriptions.get('user.self');
    if (!listener) throw new Error('nothing subscribed to user.self');
    act(() => listener(message));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    subscriptions.clear();
    client = new QueryClient();
    invalidate = vi.spyOn(client, 'invalidateQueries');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  });

  afterEach(() => {
    client.clear();
    vi.restoreAllMocks();
  });

  it('resyncs after subscribing and refreshes once per event id', () => {
    render();
    const payload = {
      eventId: 'event-1',
      notification: {
        type: 'trade.sold',
        title: 'Trade complete',
        body: 'Your trade completed.',
      },
    };

    send({ kind: 'subscribed' });
    send({ kind: 'event', event: 'notification.created', payload });
    send({ kind: 'event', event: 'notification.created', payload });

    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: notificationKeys.all,
    });
    expect(toast.add).toHaveBeenCalledTimes(1);
    expect(toast.add).toHaveBeenCalledWith({
      title: 'Trade complete',
      description: 'Your trade completed.',
    });
  });

  it('ignores malformed and unrelated events and suppresses order-placed toasts', () => {
    render();

    send({ kind: 'event', event: 'other.created', payload: {} });
    send({
      kind: 'event',
      event: 'notification.created',
      payload: { notification: { title: 'Missing ID' } },
    });
    send({
      kind: 'event',
      event: 'notification.created',
      payload: {
        eventId: 'order-event',
        notification: {
          type: 'order.placed',
          title: 'Order placed',
          body: 'Your order was placed.',
        },
      },
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(toast.add).not.toHaveBeenCalled();
  });
});
