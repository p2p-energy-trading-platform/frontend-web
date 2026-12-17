// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getDeposit } from './api';
import type { Deposit } from './api';
import {
  PENDING_DEPOSIT_KEY,
  rememberPendingDeposit,
  useDepositReturn,
} from './hooks';

vi.mock('#/env', () => ({
  env: { VITE_API_BASE_URL: 'http://api.test' },
}));

vi.mock('./api', () => ({
  getWallet: vi.fn(),
  getDeposit: vi.fn(),
  createDeposit: vi.fn(),
  requestWithdrawal: vi.fn(),
  listTransactions: vi.fn(),
  listWithdrawals: vi.fn(),
  cancelWithdrawal: vi.fn(),
  listPaymentMethods: vi.fn(() => Promise.resolve({ paymentMethods: [] })),
}));

function deposit(status: Deposit['status']): Deposit {
  return {
    depositId: 'd-1',
    status,
    amount: 100_000,
    chargeCurrency: 'lkr',
    chargeAmount: 100_000,
    createdAt: '2026-11-29T10:00:00.000Z',
  };
}

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

describe('useDepositReturn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('does nothing when the user did not just come back from Stripe', () => {
    rememberPendingDeposit('d-1');
    const { wrapper } = setup();

    const { result } = renderHook(() => useDepositReturn(undefined), {
      wrapper,
    });

    expect(result.current.state).toBe('idle');
    expect(getDeposit).not.toHaveBeenCalled();
  });

  it('waits for the deposit, then refreshes the balance once it completes', async () => {
    rememberPendingDeposit('d-1');
    vi.mocked(getDeposit)
      .mockResolvedValueOnce(deposit('pending'))
      .mockResolvedValue(deposit('completed'));
    const { wrapper, invalidate } = setup();

    const { result } = renderHook(() => useDepositReturn('success', 10), {
      wrapper,
    });

    expect(result.current.state).toBe('waiting');
    await waitFor(() => expect(result.current.state).toBe('completed'));
    expect(getDeposit).toHaveBeenCalledWith('d-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['wallet'] });
    expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBeNull();
  });

  it.each([['failed'], ['expired']] as const)(
    'reports a %s deposit',
    async (status) => {
      rememberPendingDeposit('d-1');
      vi.mocked(getDeposit).mockResolvedValue(deposit(status));
      const { wrapper } = setup();

      const { result } = renderHook(() => useDepositReturn('success', 10), {
        wrapper,
      });

      await waitFor(() => expect(result.current.state).toBe('failed'));
      expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBeNull();
    },
  );

  it('says the payment could not be checked when billing cannot be reached', async () => {
    rememberPendingDeposit('d-1');
    vi.mocked(getDeposit).mockRejectedValue(new Error('network down'));
    const { wrapper } = setup();

    const { result } = renderHook(() => useDepositReturn('success', 10), {
      wrapper,
    });

    await waitFor(() => expect(result.current.state).toBe('unconfirmed'));
  });

  it('reports a cancelled payment without asking billing', () => {
    rememberPendingDeposit('d-1');
    const { wrapper } = setup();

    const { result } = renderHook(() => useDepositReturn('cancelled'), {
      wrapper,
    });

    expect(result.current.state).toBe('cancelled');
    expect(getDeposit).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBeNull();
  });

  // Coming back to /wallet?deposit=success in another tab, or after the deposit was already
  // shown, has nothing to wait for.
  it('has nothing to wait for without a remembered deposit', () => {
    const { wrapper } = setup();

    const { result } = renderHook(() => useDepositReturn('success'), {
      wrapper,
    });

    expect(result.current.state).toBe('idle');
    expect(getDeposit).not.toHaveBeenCalled();
  });
});
