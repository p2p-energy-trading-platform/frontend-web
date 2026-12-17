// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cancelWithdrawal, listWithdrawals } from '#/features/wallet/api';
import { PendingWithdrawals } from './PendingWithdrawals';
import { renderWithQuery, withdrawal } from './wallet-test-utils';

vi.mock('#/env', () => ({ env: { VITE_API_BASE_URL: 'http://api.test' } }));
vi.mock('#/features/wallet/api', () => ({
  getWallet: vi.fn(),
  getDeposit: vi.fn(),
  createDeposit: vi.fn(),
  requestWithdrawal: vi.fn(),
  listWithdrawals: vi.fn(),
  cancelWithdrawal: vi.fn(),
}));

describe('PendingWithdrawals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists withdrawals with their status, and only pending ones can be cancelled', async () => {
    vi.mocked(listWithdrawals).mockResolvedValue({
      withdrawals: [
        withdrawal(),
        withdrawal({
          withdrawalId: 'w-2',
          amount: 20_000,
          status: 'cancelled',
        }),
      ],
    });

    renderWithQuery(<PendingWithdrawals />);

    expect(await screen.findByText('500.00 credits')).toBeTruthy();
    expect(screen.getByText('200.00 credits')).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'Cancel withdrawal' }),
    ).toHaveLength(1);
  });

  it('cancels a pending withdrawal and refreshes the list', async () => {
    vi.mocked(listWithdrawals)
      .mockResolvedValueOnce({ withdrawals: [withdrawal()] })
      .mockResolvedValue({
        withdrawals: [withdrawal({ status: 'cancelled' })],
      });
    vi.mocked(cancelWithdrawal).mockResolvedValue(
      withdrawal({ status: 'cancelled' }),
    );

    renderWithQuery(<PendingWithdrawals />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Cancel withdrawal' }),
    );

    await waitFor(() => expect(cancelWithdrawal).toHaveBeenCalledWith('w-1'));
    expect(await screen.findByText('Cancelled')).toBeTruthy();
  });

  it('shows nothing when there are no withdrawals', async () => {
    vi.mocked(listWithdrawals).mockResolvedValue({ withdrawals: [] });

    const { container } = renderWithQuery(<PendingWithdrawals />);

    await waitFor(() => expect(listWithdrawals).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
});
