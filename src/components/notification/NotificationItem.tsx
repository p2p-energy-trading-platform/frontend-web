import { Archive } from 'lucide-react';
import { cn } from 'cn';

import type { AppNotification } from '#/features/notifications/api';
import {
  notificationLink,
  notificationStyle,
  relativeTime,
} from '#/features/notifications/view';
import { Button } from '../ui/button';

export function NotificationItem({
  item,
  onOpen,
  onArchive,
}: {
  item: AppNotification;
  onOpen: (item: AppNotification) => void;
  onArchive: (item: AppNotification) => void;
}) {
  const { icon: Icon, className } = notificationStyle(item.category);
  const link = notificationLink(item.actionUrl);
  const unread = !item.readAt;

  return (
    <div className="flex gap-3 py-3">
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex min-w-0 flex-1 gap-3 text-left"
      >
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg',
            className,
          )}
        >
          <Icon className="size-4" />
        </span>

        <span className="block min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="flex items-center gap-1.5">
              {unread && (
                <>
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-accent"
                  />
                  <span className="sr-only">Unread</span>
                </>
              )}
              <span className="font-semibold text-text-primary">
                {item.title}
              </span>
            </span>
            <span
              title={new Date(item.occurredAt).toLocaleString()}
              className="max-sm:hidden shrink-0 whitespace-nowrap text-xs text-text-tertiary"
            >
              {relativeTime(item.occurredAt)}
            </span>
          </span>

          <span className="mt-0.5 block text-sm leading-relaxed text-text-tertiary">
            {item.body}
          </span>

          {link && (
            <span className="mt-1 block text-sm font-medium text-accent">
              {link.label}
            </span>
          )}
        </span>
      </button>

      <Button
        size={'icon-sm'}
        variant="ghost"
        onClick={() => onArchive(item)}
        aria-label="Archive notification"
      >
        <Archive className="size-3.5" />
      </Button>
    </div>
  );
}
