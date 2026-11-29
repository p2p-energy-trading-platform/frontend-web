import { describe, expect, it } from 'vitest';

import {
  formatCharge,
  formatCreditAmount,
  formatCreditChange,
  formatCredits,
  parseCredits,
} from './money';

describe('formatCredits', () => {
  it.each([
    [100_000, '1,000.00 credits'],
    [0, '0.00 credits'],
    [5, '0.05 credits'],
    [123_456_789, '1,234,567.89 credits'],
  ])('shows %i units as %s', (units, expected) => {
    expect(formatCredits(units)).toBe(expected);
  });
});

describe('formatCreditAmount', () => {
  it.each([
    [150_000, '1,500.00'],
    [5, '0.05'],
  ])('shows %i units as %s', (units, expected) => {
    expect(formatCreditAmount(units)).toBe(expected);
  });
});

describe('formatCreditChange', () => {
  it.each([
    [100_000, '+1,000.00'],
    [-25_050, '-250.50'],
    [-5, '-0.05'],
    [0, '0.00'],
  ])('shows %i units as %s', (units, expected) => {
    expect(formatCreditChange(units)).toBe(expected);
  });
});

describe('formatCharge', () => {
  it('uses the currency billing charged in', () => {
    expect(formatCharge(100_000, 'lkr')).toContain('1,000.00');
    expect(formatCharge(100_000, 'lkr')).toContain('LKR');
    expect(formatCharge(100_000, 'aed')).toContain('AED');
  });
});

describe('parseCredits', () => {
  it.each([
    ['10', 1_000],
    ['10.5', 1_050],
    ['10.05', 1_005],
    [' 1000 ', 100_000],
    ['0.01', 1],
  ])('reads %j as %i units', (input, units) => {
    expect(parseCredits(input)).toBe(units);
  });

  // Amounts are typed by users, so anything that is not a plain amount is refused
  // rather than rounded or guessed.
  it.each([
    [''],
    ['abc'],
    ['-5'],
    ['1.234'],
    ['1e3'],
    ['1,000'],
    ['.5'],
    ['10.'],
  ])('refuses %j', (input) => {
    expect(parseCredits(input)).toBeUndefined();
  });
});
