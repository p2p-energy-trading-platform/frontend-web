import { useNavigate } from '@tanstack/react-router';
import { Bell } from 'lucide-react';

import { Button } from '#/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu';
import type { AppNotification } from '#/features/notifications/api';
import {
  useLatestNotifications,
  useNotificationActions,
  useUnreadCount,
} from '#/features/notifications/hooks';
import { notificationLink, relativeTime } from '#/features/notifications/view';

/** Bell with the unread badge, the latest five and a link to the full page. */
export function NotificationBell() {
  const navigate = useNavigate();
  const unreadCount = useUnreadCount();
  const latest = useLatestNotifications();
  const { markRead } = useNotificationActions();
  const items = latest.data?.notifications ?? [];

  function open(item: AppNotification) {
    if (!item.readAt) markRead(item.id);
    const link = notificationLink(item.actionUrl);
    void navigate({ to: link?.to ?? '/notifications' });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            className="relative"
          />
        }
      >
        <Bell className="size-4.5 text-text-secondary" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-caption font-semibold leading-none text-accent-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80">
        {items.length === 0 && (
          <p className="px-2 py-4 text-center text-sm text-text-tertiary">
            {latest.isError
              ? 'Could not load notifications'
              : latest.isPending
                ? 'Loading...'
                : "You're all caught up"}
          </p>
        )}

        {items.map((item) => (
          <DropdownMenuItem
            key={item.id}
            onClick={() => open(item)}
            className="flex-col items-start gap-0.5"
          >
            <span className="flex items-center gap-1.5 font-medium">
              {!item.readAt && (
                <span className="size-1.5 rounded-full bg-accent" />
              )}
              {item.title}
            </span>
            <span className="text-xs text-text-tertiary">
              {relativeTime(item.occurredAt)}
            </span>
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => void navigate({ to: '/notifications' })}
          className="justify-center font-medium text-accent"
        >
          See all
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
