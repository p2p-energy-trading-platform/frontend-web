import type { PaymentMethod } from './api';

export function isCardExpired(
  card: Pick<PaymentMethod, 'expMonth' | 'expYear'>,
  now = new Date(),
): boolean {
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  return (
    card.expYear < currentYear ||
    (card.expYear === currentYear && card.expMonth < currentMonth)
  );
}
