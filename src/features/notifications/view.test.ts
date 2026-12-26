import { describe, expect, it } from 'vitest';

import { notificationLink, relativeTime } from './view';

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
});
