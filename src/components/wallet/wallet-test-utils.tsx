import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { Transaction, Wallet, Withdrawal } from '#/features/wallet/api';

export function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

export function wallet(overrides: Partial<Wallet> = {}): Wallet {
  return {
    walletId: 'wallet-1',
    userId: 'user-1',
    available: 100_000,
    reserved: 4_646,
    total: 104_646,
    status: 'active',
    updatedAt: '2026-11-29T10:00:00.000Z',
    ...overrides,
  };
}

export function withdrawal(overrides: Partial<Withdrawal> = {}): Withdrawal {
  return {
    withdrawalId: 'w-1',
    amount: 50_000,
    status: 'pending',
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
    ...overrides,
  };
}

export function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'entry-1',
    type: 'deposit',
    status: 'completed',
    amount: 100_000,
    balanceAfter: 100_000,
    reference: 'a1b2c3d4-0000-4000-8000-000000000001',
    createdAt: '2026-11-29T10:00:00.000Z',
    ...overrides,
  };
}
