// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createDeposit } from '#/features/wallet/api';
import { PENDING_DEPOSIT_KEY } from '#/features/wallet/hooks';
import { ApiError, NetworkError } from '#/lib/api-client';
import { DepositDialog } from './DepositDialog';
import { renderWithQuery } from './wallet-test-utils';

vi.mock('#/env', () => ({ env: { VITE_API_BASE_URL: 'http://api.test' } }));
vi.mock('#/features/wallet/api', () => ({
  getWallet: vi.fn(),
  getDeposit: vi.fn(),
  createDeposit: vi.fn(),
  requestWithdrawal: vi.fn(),
  listTransactions: vi.fn(),
  listWithdrawals: vi.fn(),
  cancelWithdrawal: vi.fn(),
}));

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_1';

function openAndEnter(amount: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Deposit' }));
  fireEvent.change(screen.getByLabelText('Amount (credits)'), {
    target: { value: amount },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }));
}

describe('DepositDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('creates the deposit and sends the user to Stripe Checkout', async () => {
    vi.mocked(createDeposit).mockResolvedValue({
      depositId: 'd-1',
      status: 'pending',
      amount: 100_000,
      chargeCurrency: 'lkr',
      chargeAmount: 100_000,
      createdAt: '2026-11-29T10:00:00.000Z',
      checkoutUrl: CHECKOUT_URL,
    });
    const redirect = vi.fn();

    renderWithQuery(<DepositDialog redirect={redirect} />);
    openAndEnter('1000');

    await waitFor(() => expect(redirect).toHaveBeenCalledWith(CHECKOUT_URL));
    expect(vi.mocked(createDeposit).mock.calls[0]?.[0]).toBe(100_000);
    expect(vi.mocked(createDeposit).mock.calls[0]?.[1]).toMatch(
      /^[A-Za-z0-9_-]{8,64}$/,
    );
    // Remembered so the wallet page can follow the deposit after Stripe sends the user back.
    expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBe('d-1');
  });

  it.each([
    ['below the 500 credit minimum', '499.99'],
    ['not a valid amount', '10.555'],
    ['empty', ''],
  ])('refuses an amount %s', async (_name, amount) => {
    const redirect = vi.fn();
    renderWithQuery(<DepositDialog redirect={redirect} />);

    openAndEnter(amount);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(createDeposit).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('shows billing refusing the deposit', async () => {
    vi.mocked(createDeposit).mockRejectedValue(
      new ApiError(
        400,
        'VALIDATION_ERROR',
        'maximum deposit is 1000000000',
        undefined,
        [],
        undefined,
      ),
    );
    const redirect = vi.fn();

    renderWithQuery(<DepositDialog redirect={redirect} />);
    openAndEnter('1000');

    expect(await screen.findByText(/maximum deposit/)).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('retries a failed deposit with the same key, so billing returns the first deposit', async () => {
    vi.mocked(createDeposit).mockRejectedValue(new NetworkError());
    renderWithQuery(<DepositDialog redirect={vi.fn()} />);

    openAndEnter('1000');
    await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(1));
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue to payment' }),
    );
    await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(2));

    const calls = vi.mocked(createDeposit).mock.calls;
    expect(calls[1]?.[1]).toBe(calls[0]?.[1]);
  });

  it('uses a new key when the amount changes after a failed attempt', async () => {
    vi.mocked(createDeposit).mockRejectedValue(new NetworkError());
    renderWithQuery(<DepositDialog redirect={vi.fn()} />);

    openAndEnter('1000');
    await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('Amount (credits)'), {
      target: { value: '2000' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue to payment' }),
    );
    await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(2));

    // Reusing the key for a different amount would be refused as a conflict.
    const calls = vi.mocked(createDeposit).mock.calls;
    expect(calls[1]?.[0]).toBe(200_000);
    expect(calls[1]?.[1]).not.toBe(calls[0]?.[1]);
  });
});
