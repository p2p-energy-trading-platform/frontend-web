import { describe, expect, it } from 'vitest';

import { groupByDay, notificationLink, relativeTime } from './view';
import type { AppNotification } from './api';

function notification(id: string, occurredAt: Date): AppNotification {
  return {
    id,
    type: 'trade.sold',
    category: 'trading',
    title: id,
    body: '',
    data: {},
    occurredAt: occurredAt.toISOString(),
  };
}

describe('notification view helpers', () => {
  it('links trades and orders to their history page', () => {
    expect(notificationLink('/trades/1')?.to).toBe('/history/trades');
    expect(notificationLink('/orders/1')?.to).toBe('/history/orders');
    expect(notificationLink('/other')).toBeNull();
    expect(notificationLink()).toBeNull();
  });

  it('shows relative time', () => {
    const now = Date.parse('2026-12-25T12:00:00Z');

    expect(relativeTime('2026-12-25T11:59:30Z', now)).toBe('just now');
    expect(relativeTime('2026-12-25T11:58:00Z', now)).toBe('2 min ago');
    expect(relativeTime('2026-12-23T12:00:00Z', now)).toBe('2 days ago');
  });

  it('groups notifications by local day and omits empty groups', () => {
    const now = new Date(2026, 11, 25, 12);
    const today = new Date(2026, 11, 25, 8);
    const yesterday = new Date(2026, 11, 24, 8);
    const earlier = new Date(2026, 11, 22, 8);

    expect(
      groupByDay(
        [
          notification('earlier', earlier),
          notification('today', today),
          notification('yesterday', yesterday),
        ],
        now,
      ),
    ).toEqual([
      { dateLabel: 'Today', items: [notification('today', today)] },
      { dateLabel: 'Yesterday', items: [notification('yesterday', yesterday)] },
      { dateLabel: 'Earlier', items: [notification('earlier', earlier)] },
    ]);
  });

  it('omits empty day groups', () => {
    const now = new Date(2026, 11, 25, 12);
    const item = notification('today', new Date(2026, 11, 25, 8));

    expect(groupByDay([item], now)).toEqual([
      { dateLabel: 'Today', items: [item] },
    ]);
  });
});
