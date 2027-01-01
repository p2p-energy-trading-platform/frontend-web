import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import {
  archiveNotification,
  getUnreadCount,
  listNotifications,
  markAllAsRead,
  markAsRead,
  unsubscribe,
} from './api';
import type { AppNotification, NotificationPage } from './api';

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: ['notifications', 'list'] as const,
  latest: ['notifications', 'latest'] as const,
  unread: ['notifications', 'unread-count'] as const,
};

export function useUnsubscribe() {
  return useMutation({
    mutationFn: ({ token }: { token: string }) => unsubscribe(token),
  });
}

export function useUnreadCount(): number {
  const query = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: getUnreadCount,
  });

  return query.data?.unreadCount ?? 0;
}

/** The newest few, for the bell's dropdown. */
export function useLatestNotifications() {
  return useQuery({
    queryKey: notificationKeys.latest,
    queryFn: () => listNotifications({ limit: 5 }),
  });
}

export function useNotificationList(unreadOnly: boolean, category?: string) {
  return useInfiniteQuery({
    queryKey: [...notificationKeys.lists, unreadOnly, category ?? 'all'],
    queryFn: ({ pageParam }) =>
      listNotifications({ cursor: pageParam, unreadOnly, category }),
    initialPageParam: '',
    getNextPageParam: (lastPage: NotificationPage) => lastPage.nextCursor,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: notificationKeys.all });

  const markRead = useMutation({
    mutationFn: (id: string) => markAsRead([id]),
    onSettled: refresh,
  });

  const markAllRead = useMutation({
    mutationFn: () => {
      const loaded: Array<AppNotification> = [
        ...queryClient
          .getQueriesData<InfiniteData<NotificationPage>>({
            queryKey: notificationKeys.lists,
          })
          .flatMap(([, data]) => data?.pages ?? [])
          .flatMap((page) => page.notifications),
        ...(queryClient.getQueryData<NotificationPage>(notificationKeys.latest)
          ?.notifications ?? []),
      ];
      const times = loaded.map((item) => Date.parse(item.occurredAt));
      // +1 ms: the database keeps finer times than the app receives
      const upTo = times.length > 0 ? Math.max(...times) + 1 : Date.now();

      return markAllAsRead(new Date(upTo).toISOString());
    },
    onSettled: refresh,
  });

  const archive = useMutation({
    mutationFn: archiveNotification,
    onSettled: refresh,
  });

  return {
    markRead: markRead.mutate,
    markAllRead: () => markAllRead.mutate(),
    archive: archive.mutate,
  };
}
