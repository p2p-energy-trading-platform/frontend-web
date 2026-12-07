// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getWallet } from '#/features/wallet/api';
import { ApiError } from '#/lib/api-client';
import { BalanceHero } from './BalanceHero';
import { renderWithQuery, wallet } from './wallet-test-utils';

vi.mock('#/env', () => ({ env: { VITE_API_BASE_URL: 'http://api.test' } }));
vi.mock('#/features/wallet/api', () => ({
  getWallet: vi.fn(),
  getDeposit: vi.fn(),
  createDeposit: vi.fn(),
  requestWithdrawal: vi.fn(),
  listTransactions: vi.fn(),
  listWithdrawals: vi.fn(),
  cancelWithdrawal: vi.fn(),
  listPaymentMethods: vi.fn(() => Promise.resolve({ paymentMethods: [] })),
}));

describe('BalanceHero', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the real balance in credits', async () => {
    vi.mocked(getWallet).mockResolvedValue(wallet());

    renderWithQuery(<BalanceHero />);

    expect(await screen.findByText('1,000.00 credits')).toBeTruthy();
    expect(screen.getByText('46.46 credits')).toBeTruthy();
    expect(screen.getByText('1,046.46 credits')).toBeTruthy();
  });

  it('shows a loading state, then the balance', async () => {
    vi.mocked(getWallet).mockResolvedValue(wallet());

    renderWithQuery(<BalanceHero />);

    expect(screen.getByLabelText('Loading balance')).toBeTruthy();
    expect(await screen.findByText('1,000.00 credits')).toBeTruthy();
  });

  it('shows an error with a way to try again', async () => {
    vi.mocked(getWallet)
      .mockRejectedValueOnce(
        new ApiError(
          503,
          'UPSTREAM_UNAVAILABLE',
          'Service temporarily unavailable.',
          undefined,
          [],
          undefined,
        ),
      )
      .mockResolvedValue(wallet());

    renderWithQuery(<BalanceHero />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() =>
      expect(screen.getByText('1,000.00 credits')).toBeTruthy(),
    );
  });

  it('tells the user when the wallet is frozen and blocks withdrawing', async () => {
    vi.mocked(getWallet).mockResolvedValue(wallet({ status: 'frozen' }));

    renderWithQuery(<BalanceHero />);

    expect(await screen.findByText(/frozen/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Withdraw' }).hasAttribute('disabled'),
    ).toBe(true);
  });
});
