// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppNotification, NotificationPage } from './api';
import { markAllAsRead } from './api';
import { notificationKeys, useNotificationActions } from './hooks';

vi.mock('./api', () => ({
  archiveNotification: vi.fn(),
  getUnreadCount: vi.fn(),
  listNotifications: vi.fn(),
  markAllAsRead: vi.fn(),
  markAsRead: vi.fn(),
  unsubscribe: vi.fn(),
}));

const markAllAsReadMock = vi.mocked(markAllAsRead);

function notification(id: string, occurredAt: string): AppNotification {
  return {
    id,
    type: 'trade.sold',
    category: 'trading',
    title: id,
    body: '',
    data: {},
    occurredAt,
  };
}

describe('useNotificationActions mark all read', () => {
  let client: QueryClient;

  function render() {
    return renderHook(() => useNotificationActions(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
  }

  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    markAllAsReadMock.mockResolvedValue({ unreadCount: 0 });
  });

  afterEach(() => {
    client.clear();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('uses the newest cached notification across category lists and the bell', async () => {
    const latestTime = '2026-12-25T12:30:00.123Z';
    const tradingList: InfiniteData<NotificationPage, string> = {
      pages: [
        {
          notifications: [notification('trading', '2026-12-25T12:00:00.000Z')],
        },
      ],
      pageParams: [''],
    };
    client.setQueryData(
      [...notificationKeys.lists, false, 'trading'],
      tradingList,
    );
    client.setQueryData([...notificationKeys.lists, false, 'security'], {
      pages: [{ notifications: [notification('security', latestTime)] }],
      pageParams: [''],
    } satisfies InfiniteData<NotificationPage, string>);
    client.setQueryData<NotificationPage>(notificationKeys.latest, {
      notifications: [notification('bell', '2026-12-25T12:15:00.000Z')],
    });

    const { result } = render();
    result.current.markAllRead();

    await waitFor(() => {
      expect(markAllAsReadMock).toHaveBeenCalledWith(
        '2026-12-25T12:30:00.124Z',
      );
    });
  });

  it('uses the current time if no notification is cached', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(
      new Date('2026-12-25T12:30:00.000Z').getTime(),
    );

    const { result } = render();
    result.current.markAllRead();

    await waitFor(() => {
      expect(markAllAsReadMock).toHaveBeenCalledWith(
        '2026-12-25T12:30:00.000Z',
      );
    });
  });
});
