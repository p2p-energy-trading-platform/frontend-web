// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { cancelWithdrawal, listTransactions } from '#/features/wallet/api';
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
  cancelWithdrawal: vi.fn(),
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

function rows() {
  // The first row is the header.
  return screen.getAllByRole('row').slice(1);
}

// base-ui selects on a real press, not on a lone click event.
async function filterBy(label: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Filter by type' }));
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

  it('shows each transaction with its amount, balance, reference and status', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);

    expect(screen.getByLabelText('Loading transactions')).toBeTruthy();
    await screen.findByRole('table');

    const [pending, completed] = rows();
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

  it('asks before cancelling a pending withdrawal, then cancels it', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());
    vi.mocked(cancelWithdrawal).mockResolvedValue({
      withdrawalId: PENDING_WITHDRAWAL.reference,
      amount: 25_000,
      status: 'cancelled',
      createdAt: PENDING_WITHDRAWAL.createdAt,
      updatedAt: PENDING_WITHDRAWAL.createdAt,
    });

    renderWithQuery(<TransactionHistory />);
    await screen.findByRole('table');

    // Only the pending withdrawal can be cancelled.
    const buttons = screen.getAllByRole('button', { name: 'Cancel' });
    expect(buttons).toHaveLength(1);
    expect(within(rows()[0]).getByRole('button', { name: 'Cancel' })).toBe(
      buttons[0],
    );

    fireEvent.click(buttons[0]);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Cancel this withdrawal?')).toBeTruthy();
    expect(
      within(dialog).getByText(/250\.00 credits held for it/),
    ).toBeTruthy();
    expect(cancelWithdrawal).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel withdrawal' }),
    );

    await waitFor(() =>
      expect(cancelWithdrawal).toHaveBeenCalledWith(
        PENDING_WITHDRAWAL.reference,
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // The history is fetched again, so the cancelled withdrawal drops out.
    await waitFor(() => expect(listTransactions).toHaveBeenCalledTimes(2));
  });

  it('keeps the withdrawal when the user changes their mind', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Keep withdrawal' }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancelWithdrawal).not.toHaveBeenCalled();
  });

  it('shows why a cancel failed and keeps the dialog open', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());
    vi.mocked(cancelWithdrawal).mockRejectedValue(
      new ApiError(
        409,
        'CONFLICT',
        'Withdrawal is no longer pending.',
        undefined,
        [],
        undefined,
      ),
    );

    renderWithQuery(<TransactionHistory />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel withdrawal' }),
    );

    expect((await within(dialog).findByRole('alert')).textContent).toContain(
      'Withdrawal is no longer pending.',
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('has no page controls when everything fits on one page', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page());

    renderWithQuery(<TransactionHistory />);
    await screen.findByRole('table');

    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(screen.queryByText('Page 1')).toBeNull();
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
    await screen.findByRole('table');
    const previous = screen.getByRole('button', { name: 'Previous' });
    expect(previous.hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('+5.00')).toBeTruthy();
    expect(screen.getByText('Page 2')).toBeTruthy();
    expect(listTransactions).toHaveBeenLastCalledWith({
      type: undefined,
      cursor: 'page-2',
      limit: 8,
    });
    // The last page has no next.
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled'),
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByText('Page 1')).toBeTruthy();
    expect(rows()).toHaveLength(2);
  });

  it('filters by type from the first page', async () => {
    vi.mocked(listTransactions).mockResolvedValue(page(undefined, 'page-2'));

    renderWithQuery(<TransactionHistory />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2');

    await filterBy('Trades');

    await waitFor(() =>
      expect(listTransactions).toHaveBeenLastCalledWith({
        type: 'trade',
        cursor: undefined,
        limit: 8,
      }),
    );
    expect(await screen.findByText('Page 1')).toBeTruthy();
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

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeTruthy();
  });
});
