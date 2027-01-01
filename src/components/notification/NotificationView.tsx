import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { NotificationFeed } from '#/components/notification/NotificationFeed';
import { NotificationFilterBar } from '#/components/notification/NotificationFilterBar';
import { Button } from '#/components/ui/button';
import type { AppNotification } from '#/features/notifications/api';
import {
  useNotificationActions,
  useNotificationList,
  useUnreadCount,
} from '#/features/notifications/hooks';
import { notificationLink } from '#/features/notifications/view';

export default function NotificationView() {
  const navigate = useNavigate();
  const [category, setCategory] = useState<string>();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const list = useNotificationList(unreadOnly, category);
  const unreadCount = useUnreadCount();
  const { markRead, markAllRead, archive } = useNotificationActions();

  const items = list.data?.pages.flatMap((page) => page.notifications) ?? [];

  function open(item: AppNotification) {
    if (!item.readAt) markRead(item.id);
    const link = notificationLink(item.actionUrl);
    if (link) void navigate({ to: link.to });
  }

  return (
    <main
      className="flex w-full flex-1 flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8"
      data-source="gateway"
    >
      <div className="flex items-center gap-2">
        <h1 className="text-heading-2 text-text-primary">Notifications</h1>
        {unreadCount > 0 && (
          <span className="flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </div>

      <NotificationFilterBar
        category={category}
        onCategoryChange={setCategory}
        unreadOnly={unreadOnly}
        onUnreadOnlyChange={setUnreadOnly}
        canMarkAllRead={unreadCount > 0}
        onMarkAllRead={markAllRead}
      />

      {list.isPending ? (
        <div className="flex flex-1 items-center justify-center text-sm text-text-tertiary">
          Loading notifications...
        </div>
      ) : list.isError && !list.data ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-sm text-text-tertiary">
          Could not load notifications.
          <Button variant="outline" onClick={() => void list.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <NotificationFeed
            items={items}
            onOpen={open}
            onArchive={(item) => archive(item.id)}
          />
          {list.hasNextPage && (
            <Button
              variant="outline"
              className="self-center"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? 'Loading...' : 'Load more'}
            </Button>
          )}
        </>
      )}
    </main>
  );
}
