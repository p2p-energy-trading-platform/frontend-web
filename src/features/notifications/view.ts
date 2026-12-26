import {
  Bell,
  CloudSun,
  Megaphone,
  ShieldCheck,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import type { AppNotification } from './api';

export const NOTIFICATION_CATEGORIES = [
  { value: undefined, label: 'All' },
  { value: 'trading', label: 'Trading' },
  { value: 'security', label: 'Security' },
  { value: 'device_alerts', label: 'Device alerts' },
  { value: 'market_alerts', label: 'Market alerts' },
  { value: 'product_news', label: 'Product news' },
] as const;

const STYLES: Record<string, { icon: LucideIcon; className: string }> = {
  trading: { icon: Zap, className: 'bg-accent/15 text-accent' },
  security: { icon: ShieldCheck, className: 'bg-chart-4/15 text-chart-4' },
  device_alerts: {
    icon: TriangleAlert,
    className: 'bg-chart-3/15 text-chart-3',
  },
  market_alerts: { icon: CloudSun, className: 'bg-chart-4/15 text-chart-4' },
  product_news: {
    icon: Megaphone,
    className: 'bg-secondary text-text-secondary',
  },
};

export function notificationStyle(category: string) {
  return (
    STYLES[category] ?? {
      icon: Bell,
      className: 'bg-secondary text-text-secondary',
    }
  );
}

/** The page a notification opens. Exact order and trade pages do not exist yet. */
export function notificationLink(actionUrl?: string) {
  if (actionUrl?.startsWith('/trades/')) {
    return { to: '/history/trades', label: 'View trade' } as const;
  }
  if (actionUrl?.startsWith('/orders/')) {
    return { to: '/history/orders', label: 'View order' } as const;
  }
  return null;
}

/** "just now", "2 min ago", "3 h ago", "5 days ago" */
export function relativeTime(occurredAt: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(occurredAt)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/** Today / Yesterday / Earlier by local date, without empty groups. */
export function groupByDay(
  items: ReadonlyArray<AppNotification>,
  now = new Date(),
) {
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayLabel = (item: AppNotification) => {
    const days = Math.round(
      (startOfDay(now) - startOfDay(new Date(item.occurredAt))) / 86_400_000,
    );
    if (days <= 0) return 'Today';
    return days === 1 ? 'Yesterday' : 'Earlier';
  };

  return ['Today', 'Yesterday', 'Earlier']
    .map((dateLabel) => ({
      dateLabel,
      items: items.filter((item) => dayLabel(item) === dateLabel),
    }))
    .filter((group) => group.items.length > 0);
}
