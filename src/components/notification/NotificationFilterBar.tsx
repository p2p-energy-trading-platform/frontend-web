import { cn } from 'cn';

import { NOTIFICATION_CATEGORIES } from '#/features/notifications/view';
import { Button } from '../ui/button';

function Chip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-medium transition',
        active
          ? 'border-accent bg-accent/15 text-accent'
          : 'border-border-subtle bg-secondary text-text-secondary hover:bg-muted',
      )}
    >
      {label}
    </button>
  );
}

export function NotificationFilterBar({
  category,
  onCategoryChange,
  unreadOnly,
  onUnreadOnlyChange,
  canMarkAllRead,
  onMarkAllRead,
}: {
  category?: string;
  onCategoryChange: (category?: string) => void;
  unreadOnly: boolean;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
  canMarkAllRead: boolean;
  onMarkAllRead: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {NOTIFICATION_CATEGORIES.map((option) => (
          <Chip
            key={option.label}
            label={option.label}
            active={option.value === category}
            onClick={() => onCategoryChange(option.value)}
          />
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Chip
          label="Unread only"
          active={unreadOnly}
          onClick={() => onUnreadOnlyChange(!unreadOnly)}
        />
        <Button disabled={!canMarkAllRead} onClick={onMarkAllRead}>
          Mark all read
        </Button>
      </div>
    </div>
  );
}
