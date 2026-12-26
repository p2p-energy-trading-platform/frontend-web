import { Bell } from 'lucide-react';

import { Card } from '#/components/ui/card';
import { EmptyState } from '#/components/ui/empty-state';
import type { AppNotification } from '#/features/notifications/api';
import { groupByDay } from '#/features/notifications/view';
import { NotificationItem } from './NotificationItem';

export function NotificationFeed({
  items,
  onOpen,
  onArchive,
}: {
  items: Array<AppNotification>;
  onOpen: (item: AppNotification) => void;
  onArchive: (item: AppNotification) => void;
}) {
  if (items.length === 0) {
    return (
      <Card className="p-0">
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="New notifications will show up here."
        />
      </Card>
    );
  }

  return (
    <Card className="gap-0 p-0">
      {groupByDay(items).map((group) => (
        <div key={group.dateLabel} className="px-5 py-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-tertiary">
            {group.dateLabel}
          </p>
          <div className="divide-y divide-border-subtle">
            {group.items.map((item) => (
              <NotificationItem
                key={item.id}
                item={item}
                onOpen={onOpen}
                onArchive={onArchive}
              />
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}
