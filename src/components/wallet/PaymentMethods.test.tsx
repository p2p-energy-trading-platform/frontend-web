// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWallet } from '#/hooks/useWallet';
import type { BankAccount, PaymentCard } from './payment-types';
import { MAX_PAYMENT_METHODS, PaymentMethods } from './PaymentMethods';

vi.mock('#/hooks/useWallet', () => ({ useWallet: vi.fn() }));

function cards(n: number): Array<PaymentCard> {
  return Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    last4: String(1000 + i),
    brand: 'visa' as const,
    expiry: '09/27',
    verified: true,
    isDefault: i === 0,
  }));
}

function accounts(n: number): Array<BankAccount> {
  return Array.from({ length: n }, (_, i) => ({
    id: `b${i}`,
    bankName: `Bank ${i}`,
    maskedIban: `•••• ${1000 + i}`,
    last4: String(1000 + i),
    verified: true,
    isDefault: i === 0,
  }));
}

function renderWith(cardCount: number, accountCount: number) {
  vi.mocked(useWallet).mockReturnValue({
    source: 'demo',
    balance: { verificationNote: 'Verified with two small deposits.' },
    cards: cards(cardCount),
    accounts: accounts(accountCount),
    transactions: [],
  } as unknown as ReturnType<typeof useWallet>);
  render(<PaymentMethods />);
}

function addButton() {
  return screen.getByRole('button', { name: 'Add' });
}

describe('PaymentMethods', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows adding while under the limit', () => {
    renderWith(MAX_PAYMENT_METHODS - 1, 0);

    expect(addButton().hasAttribute('disabled')).toBe(false);
    expect(screen.queryByText(/Maximum/)).toBeNull();
  });

  it(`stops at ${MAX_PAYMENT_METHODS} cards and says why`, () => {
    renderWith(MAX_PAYMENT_METHODS, 0);

    expect(addButton().hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/Maximum 6 cards/)).toBeTruthy();
  });

  it('counts cards and bank accounts separately', () => {
    renderWith(MAX_PAYMENT_METHODS, 2);

    fireEvent.click(screen.getByText('Bank accounts'));

    expect(addButton().hasAttribute('disabled')).toBe(false);
    expect(screen.queryByText(/Maximum/)).toBeNull();
  });
});
