import { MARKET_LOCALE } from '#/data/currency';

/*
 * Billing stores every amount as whole minor units, where 1 credit = 100 units. Amounts stay
 * integers here too, and are only turned into text for display.
 */
const UNITS_PER_CREDIT = 100;

// Billing's limits, so users see the problem before submitting. The deposit minimum is higher
// than billing's: Stripe refuses a charge under 2.00 AED, about 200 LKR, the account's
// settlement currency, so 500 credits leaves room for exchange rate changes.
export const MIN_DEPOSIT_UNITS = 50_000;
export const MAX_DEPOSIT_UNITS = 1_000_000_000;
export const MIN_WITHDRAWAL_UNITS = 1_000;

export function formatCredits(units: number): string {
  const whole = Math.trunc(units / UNITS_PER_CREDIT);
  const cents = Math.abs(units % UNITS_PER_CREDIT);
  return `${whole.toLocaleString(MARKET_LOCALE)}.${String(cents).padStart(2, '0')} credits`;
}

// What Stripe charges, in the currency billing chose. The UI never assumes one.
export function formatCharge(units: number, currency: string): string {
  return new Intl.NumberFormat(MARKET_LOCALE, {
    style: 'currency',
    currency: currency.toUpperCase(),
    currencyDisplay: 'code',
  }).format(units / UNITS_PER_CREDIT);
}

/*
 * Reads an amount of credits typed by a user, with at most 2 decimal places, as units. Anything
 * else is refused rather than rounded.
 */
export function parseCredits(input: string): number | undefined {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return undefined;

  // The fraction group is optional, so it is undefined when there is no decimal point.
  const [, whole, fraction = ''] = match;
  const units =
    Number(whole) * UNITS_PER_CREDIT + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(units) ? units : undefined;
}
