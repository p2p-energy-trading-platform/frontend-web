import { describe, expect, it } from 'vitest';

import { isCardExpired } from './card-expiry';

describe('isCardExpired', () => {
  const now = new Date('2026-06-01T00:30:00+02:00');

  it.each([
    {
      name: 'previous month',
      card: { expMonth: 4, expYear: 2026 },
      expired: true,
    },
    {
      name: 'current month',
      card: { expMonth: 5, expYear: 2026 },
      expired: false,
    },
    {
      name: 'next month',
      card: { expMonth: 6, expYear: 2026 },
      expired: false,
    },
    {
      name: 'previous year',
      card: { expMonth: 12, expYear: 2025 },
      expired: true,
    },
  ])('handles a card expiring in the $name', ({ card, expired }) => {
    expect(isCardExpired(card, now)).toBe(expired);
  });
});
