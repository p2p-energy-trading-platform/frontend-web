// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requestWithdrawal } from '#/features/wallet/api';
import { NetworkError } from '#/lib/api-client';
import { WithdrawDialog } from './WithdrawDialog';
import { renderWithQuery, withdrawal } from './wallet-test-utils';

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

async function chooseBank(bank: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Bank' }));
  const option = await screen.findByRole('option', { name: bank });
  // base-ui selects on a real press, not on a lone click event.
  fireEvent.pointerDown(option);
  fireEvent.mouseDown(option);
  fireEvent.pointerUp(option);
  fireEvent.mouseUp(option);
  fireEvent.click(option);
}

async function fillIn({
  amount = '500',
  name = 'Hanan Ahmed',
  bank = 'Commercial Bank of Ceylon',
  otherBank = '',
  account = '1234567890',
} = {}) {
  fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
  fireEvent.change(screen.getByLabelText('Amount (credits)'), {
    target: { value: amount },
  });
  fireEvent.change(screen.getByLabelText('Account holder name'), {
    target: { value: name },
  });
  if (bank) await chooseBank(bank);
  if (otherBank) {
    fireEvent.change(await screen.findByLabelText('Bank name'), {
      target: { value: otherBank },
    });
  }
  fireEvent.change(screen.getByLabelText('Account number'), {
    target: { value: account },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Review withdrawal' }));
}

describe('WithdrawDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks for confirmation, then requests the withdrawal once', async () => {
    vi.mocked(requestWithdrawal).mockResolvedValue(withdrawal());

    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn();

    expect(await screen.findByText('500.00 credits')).toBeTruthy();
    expect(requestWithdrawal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));

    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
    const [input, key] = vi.mocked(requestWithdrawal).mock.calls[0] ?? [];
    expect(input).toEqual({
      amount: 50_000,
      destination: {
        accountHolderName: 'Hanan Ahmed',
        bankName: 'Commercial Bank of Ceylon',
        accountNumber: '1234567890',
      },
    });
    expect(key).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  // A double click must not send two requests, even though billing would return the first.
  it('ignores a second confirm while the first request is in flight', async () => {
    let resolve: (value: ReturnType<typeof withdrawal>) => void = () => {};
    vi.mocked(requestWithdrawal).mockReturnValue(
      new Promise((r) => (resolve = r)),
    );

    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn();
    const confirm = await screen.findByRole('button', {
      name: 'Confirm withdrawal',
    });

    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(true));
    resolve(withdrawal());

    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
  });

  it.each([
    ['more than the available balance', { amount: '1000.01' }],
    ['below the 10 credit minimum', { amount: '9' }],
    ['no account holder', { name: '' }],
    ['no bank', { bank: '' }],
    ['"Other bank" with no name', { bank: 'Other bank' }],
    ['an invalid account number', { account: '12$' }],
    ['an account number with letters', { account: 'AB12345678' }],
    ['a holder name with digits', { name: 'Hanan 2' }],
  ])('refuses %s', async (_name, values) => {
    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn(values);

    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: 'Confirm withdrawal' }),
    ).toBeNull();
    expect(requestWithdrawal).not.toHaveBeenCalled();
  });

  it('sends the account number without the spaces and hyphens typed', async () => {
    vi.mocked(requestWithdrawal).mockResolvedValue(withdrawal());

    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn({ account: '1234-5678 90' });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm withdrawal' }),
    );

    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
    expect(
      vi.mocked(requestWithdrawal).mock.calls[0]?.[0].destination.accountNumber,
    ).toBe('1234567890');
  });

  it('sends the typed name when the bank is not listed', async () => {
    vi.mocked(requestWithdrawal).mockResolvedValue(withdrawal());

    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn({ bank: 'Other bank', otherBank: '  Lanka Credit Bank ' });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm withdrawal' }),
    );

    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
    expect(
      vi.mocked(requestWithdrawal).mock.calls[0]?.[0].destination.bankName,
    ).toBe('Lanka Credit Bank');
  });

  it('asks to pick a listed bank instead of typing it', async () => {
    renderWithQuery(<WithdrawDialog available={100_000} />);
    await fillIn({ bank: 'Other bank', otherBank: 'BOC' });

    expect(
      await screen.findByText(
        'Bank of Ceylon is in the list. Choose it there instead.',
      ),
    ).toBeTruthy();
    expect(requestWithdrawal).not.toHaveBeenCalled();
  });

  it('cannot be opened without enough available balance', () => {
    renderWithQuery(<WithdrawDialog available={999} />);

    expect(
      screen.getByRole('button', { name: 'Withdraw' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('retries a failed withdrawal with the same key, so billing returns the first one', async () => {
    vi.mocked(requestWithdrawal).mockRejectedValue(new NetworkError());
    renderWithQuery(<WithdrawDialog available={100_000} />);

    await fillIn();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm withdrawal' }),
    );
    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(2));

    const calls = vi.mocked(requestWithdrawal).mock.calls;
    expect(calls[1]?.[1]).toBe(calls[0]?.[1]);
  });

  it('uses a new key when the request changes after a failed attempt', async () => {
    vi.mocked(requestWithdrawal).mockRejectedValue(new NetworkError());
    renderWithQuery(<WithdrawDialog available={100_000} />);

    await fillIn();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm withdrawal' }),
    );
    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.change(screen.getByLabelText('Amount (credits)'), {
      target: { value: '600' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Review withdrawal' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirm withdrawal' }),
    );
    await waitFor(() => expect(requestWithdrawal).toHaveBeenCalledTimes(2));

    // Reusing the key for a different request would be refused as a conflict.
    const calls = vi.mocked(requestWithdrawal).mock.calls;
    expect(calls[1]?.[0].amount).toBe(60_000);
    expect(calls[1]?.[1]).not.toBe(calls[0]?.[1]);
  });
});
