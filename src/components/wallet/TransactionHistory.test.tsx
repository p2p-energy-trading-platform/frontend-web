// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listTransactions } from '#/features/wallet/api';
import { ApiError } from '#/lib/api-client';
import { TransactionHistory } from './TransactionHistory';
import { renderWithQuery, transaction } from './wallet-test-utils';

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

const PENDING_WITHDRAWAL = transaction({
  id: 'pending-w-1',
  type: 'withdrawal',
  status: 'pending',
  amount: -25_000,
  balanceAfter: null,
  reference: 'b2c3d4e5-0000-4000-8000-000000000002',
});

function page(
  items = [PENDING_WITHDRAWAL, transaction()],
  nextCursor: string | null = null,
) {
  return { items, nextCursor };
}

// base-ui selects on a real press, not on a lone click event.
async function filterBy(label: string) {
  fireEvent.click(
    screen.getByRole('combobox', { name: 'Filter transactions' }),
  );
  const option = await screen.findByRole('option', { name: label });
  fireEvent.pointerDown(option);
  fireEvent.mouseDown(option);
  fireEvent.pointerUp(option);
  fireEvent.mouseUp(option);
  fireEvent.click(option);
}

describe('TransactionHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows each transaction in a table with its amount, balance, reference and status', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);

    expect(screen.getByLabelText('Loading transactions')).toBeTruthy();

    await screen.findByRole('table');

    // The first row is the header.
    const [pending, completed] = screen.getAllByRole('row').slice(1);
    const pendingCells = within(pending);
    expect(pendingCells.getByText('Withdrawal')).toBeTruthy();
    expect(pendingCells.getByText('-250.00')).toBeTruthy();
    expect(pendingCells.getByText('—')).toBeTruthy();
    expect(pendingCells.getByText('Pending')).toBeTruthy();
    expect(
      pendingCells.getByTitle(PENDING_WITHDRAWAL.reference).textContent,
    ).toBe('b2c3d4e5');

    const completedCells = within(completed);
    expect(completedCells.getByText('Deposit')).toBeTruthy();
    expect(completedCells.getByText('+1,000.00')).toBeTruthy();
    expect(completedCells.getByText('1,000.00')).toBeTruthy();
    expect(completedCells.getByText('Completed')).toBeTruthy();
    expect(listTransactions).toHaveBeenCalledWith({
      type: undefined,
      cursor: undefined,
      limit: 8,
    });
  });

  it('has no cancel action in the history', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);
    await screen.findByText('Withdrawal');

    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull();
  });

  it('has no page controls when everything fits on one page', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);
    await screen.findByText('Withdrawal');

    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });

  it('pages forward with the cursor and back again', async () => {
    vi.mocked(listTransactions).mockImplementation(({ cursor }) =>
      Promise.resolve(
        cursor === 'page-2'
          ? page([transaction({ id: 'entry-9', amount: 500 })])
          : page(undefined, 'page-2'),
      ),
    );

    renderWithQuery(<TransactionHistory />);
    await screen.findByText('Withdrawal');
    expect(
      screen.getByRole('button', { name: 'Previous' }).hasAttribute('disabled'),
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('+5.00')).toBeTruthy();
    expect(listTransactions).toHaveBeenLastCalledWith({
      type: undefined,
      cursor: 'page-2',
      limit: 8,
    });
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled'),
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByText('Withdrawal')).toBeTruthy();
  });

  it('filters by type from the first page', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page(undefined, 'page-2'));

    renderWithQuery(<TransactionHistory />);
    await screen.findByText('Withdrawal');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await filterBy('Trades');

    await waitFor(() =>
      expect(listTransactions).toHaveBeenLastCalledWith({
        type: 'trade',
        cursor: undefined,
        limit: 8,
      }),
    );
  });

  it('says when there is nothing to show', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page([]));

    renderWithQuery(<TransactionHistory />);

    expect(await screen.findByText('No transactions yet')).toBeTruthy();

    await filterBy('Deposits');

    expect(await screen.findByText('No deposits yet')).toBeTruthy();
  });

  it('shows an error with a way to try again', async () => {
    vi.mocked(listTransactions)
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
      .mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);

    expect(
      await screen.findByText("Couldn't load your transactions"),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Withdrawal')).toBeTruthy();
  });
});
