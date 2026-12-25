// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createDeposit, listPaymentMethods } from '#/features/wallet/api';
import type { Deposit, PaymentMethod } from '#/features/wallet/api';
import {
  paymentMethodsQueryOptions,
  PENDING_DEPOSIT_KEY,
} from '#/features/wallet/hooks';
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
  listPaymentMethods: vi.fn(),
}));

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_1';

function openAndEnter(amount: string, submit = 'Continue to payment') {
  fireEvent.click(screen.getByRole('button', { name: 'Deposit' }));
  fireEvent.change(screen.getByLabelText('Amount (credits)'), {
    target: { value: amount },
  });
  fireEvent.click(screen.getByRole('button', { name: submit }));
}

function savedCard(overrides: Partial<PaymentMethod> = {}): PaymentMethod {
  return {
    id: 'pm_visa',
    brand: 'visa',
    last4: '4242',
    expMonth: 9,
    expYear: 2099,
    isDefault: true,
    ...overrides,
  };
}

function pendingDeposit(overrides: Partial<Deposit> = {}): Deposit {
  return {
    depositId: 'd-1',
    status: 'pending',
    amount: 100_000,
    chargeCurrency: 'lkr',
    chargeAmount: 100_000,
    createdAt: '2026-11-29T10:00:00.000Z',
    ...overrides,
  };
}

async function choosePayWith(name: string | RegExp) {
  fireEvent.click(await screen.findByRole('combobox', { name: 'Pay with' }));
  const option = await screen.findByRole('option', { name });
  fireEvent.pointerDown(option);
  fireEvent.mouseDown(option);
  fireEvent.pointerUp(option);
  fireEvent.mouseUp(option);
  fireEvent.click(option);
}

describe('DepositDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [] });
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
  describe('with a saved card', () => {
    const MASTERCARD = savedCard({
      id: 'pm_mc',
      brand: 'mastercard',
      last4: '4444',
      isDefault: false,
    });

    beforeEach(() => {
      vi.mocked(listPaymentMethods).mockResolvedValue({
        paymentMethods: [MASTERCARD, savedCard()],
      });
    });

    async function openWithCards() {
      fireEvent.click(screen.getByRole('button', { name: 'Deposit' }));
      await screen.findByRole('combobox', { name: 'Pay with' });
    }

    it('charges the default card in one click, then follows the payment on the wallet page', async () => {
      vi.mocked(createDeposit).mockResolvedValue(pendingDeposit());
      const redirect = vi.fn();

      renderWithQuery(<DepositDialog redirect={redirect} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

      await waitFor(() =>
        expect(redirect).toHaveBeenCalledWith('/wallet?deposit=success'),
      );
      const [amount, key, card] = vi.mocked(createDeposit).mock.calls[0] ?? [];
      expect(amount).toBe(100_000);
      expect(key).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
      expect(card).toBe('pm_visa');
      expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBe('d-1');
    });

    it('does not offer or submit an expired default card', async () => {
      vi.mocked(listPaymentMethods).mockResolvedValue({
        paymentMethods: [savedCard({ expMonth: 1, expYear: 2000 }), MASTERCARD],
      });
      vi.mocked(createDeposit).mockResolvedValue(pendingDeposit());

      renderWithQuery(<DepositDialog redirect={vi.fn()} />);
      await openWithCards();

      const payWith = screen.getByRole('combobox', { name: 'Pay with' });
      expect(payWith.textContent).toContain('•••• 4444');
      fireEvent.click(payWith);
      expect(screen.queryByRole('option', { name: /4242/ })).toBeNull();
      expect(screen.getByRole('option', { name: /4444/ })).toBeTruthy();
      fireEvent.click(payWith);

      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

      await waitFor(() =>
        expect(vi.mocked(createDeposit).mock.calls[0]?.[2]).toBe('pm_mc'),
      );
    });

    it('does not charge a card that expires while the dialog is open', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(new Date(Date.UTC(2099, 0, 31, 12)));
        vi.mocked(listPaymentMethods).mockResolvedValue({
          paymentMethods: [
            savedCard({ expMonth: 1, expYear: 2099, isDefault: true }),
          ],
        });

        renderWithQuery(<DepositDialog redirect={vi.fn()} />);
        await openWithCards();
        fireEvent.change(screen.getByLabelText('Amount (credits)'), {
          target: { value: '1000' },
        });

        expect(screen.getByRole('button', { name: 'Pay now' })).toBeTruthy();

        vi.setSystemTime(new Date(Date.UTC(2099, 1, 1, 12)));
        fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

        await waitFor(() =>
          expect(
            screen.getByRole('button', { name: 'Continue to payment' }),
          ).toBeTruthy(),
        );
        expect(createDeposit).not.toHaveBeenCalled();
        expect(
          screen.getByRole('combobox', { name: 'Pay with' }).textContent,
        ).toContain('A new card on Stripe');
      } finally {
        vi.useRealTimers();
      }
    });

    it('falls back to Stripe Checkout when a refresh leaves only expired cards', async () => {
      const expiredDefault = savedCard({ expMonth: 1, expYear: 2000 });
      vi.mocked(createDeposit).mockResolvedValue(
        pendingDeposit({ checkoutUrl: CHECKOUT_URL }),
      );
      const redirect = vi.fn();
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: Infinity },
          mutations: { retry: false },
        },
      });
      queryClient.setQueryData(paymentMethodsQueryOptions.queryKey, {
        paymentMethods: [savedCard()],
      });

      render(
        <QueryClientProvider client={queryClient}>
          <DepositDialog redirect={redirect} />
        </QueryClientProvider>,
      );
      await openWithCards();
      const payWith = screen.getByRole('combobox', { name: 'Pay with' });
      expect(payWith.textContent).toContain('•••• 4242');

      await act(async () => {
        queryClient.setQueryData(paymentMethodsQueryOptions.queryKey, {
          paymentMethods: [expiredDefault],
        });
      });

      await waitFor(() =>
        expect(payWith.textContent).toContain('A new card on Stripe'),
      );
      fireEvent.click(payWith);
      expect(screen.queryByRole('option', { name: /4242/ })).toBeNull();
      fireEvent.click(payWith);

      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: 'Continue to payment' }),
      );

      await waitFor(() => expect(redirect).toHaveBeenCalledWith(CHECKOUT_URL));
      expect(vi.mocked(createDeposit).mock.calls[0]?.[2]).toBeUndefined();
    });

    it("sends the user to the bank's page when it asks for 3-D Secure", async () => {
      const bankPage = 'https://hooks.stripe.com/3d_secure_2/authenticate/pi_1';
      vi.mocked(createDeposit).mockResolvedValue(
        pendingDeposit({ checkoutUrl: bankPage }),
      );
      const redirect = vi.fn();

      renderWithQuery(<DepositDialog redirect={redirect} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

      await waitFor(() => expect(redirect).toHaveBeenCalledWith(bankPage));
      expect(sessionStorage.getItem(PENDING_DEPOSIT_KEY)).toBe('d-1');
    });

    it('charges another saved card the user picks', async () => {
      vi.mocked(createDeposit).mockResolvedValue(pendingDeposit());

      renderWithQuery(<DepositDialog redirect={vi.fn()} />);
      await openWithCards();
      await choosePayWith(/4444/);
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

      await waitFor(() =>
        expect(vi.mocked(createDeposit).mock.calls[0]?.[2]).toBe('pm_mc'),
      );
    });

    it('can still pay with a new card on Stripe Checkout', async () => {
      vi.mocked(createDeposit).mockResolvedValue(
        pendingDeposit({ checkoutUrl: CHECKOUT_URL }),
      );
      const redirect = vi.fn();

      renderWithQuery(<DepositDialog redirect={redirect} />);
      await openWithCards();
      await choosePayWith('A new card on Stripe');
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: 'Continue to payment' }),
      );

      await waitFor(() => expect(redirect).toHaveBeenCalledWith(CHECKOUT_URL));
      expect(vi.mocked(createDeposit).mock.calls[0]?.[2]).toBeUndefined();
    });

    it("shows the bank's reason when the card is declined", async () => {
      vi.mocked(createDeposit).mockRejectedValue(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'payment declined: Your card was declined.',
          undefined,
          [],
          undefined,
        ),
      );
      const redirect = vi.fn();

      renderWithQuery(<DepositDialog redirect={redirect} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));

      expect(await screen.findByText(/Your card was declined/)).toBeTruthy();
      expect(redirect).not.toHaveBeenCalled();
    });

    it('uses a new key when retrying after a 400 error', async () => {
      vi.mocked(createDeposit).mockRejectedValue(
        new ApiError(
          400,
          'VALIDATION_ERROR',
          'card declined',
          undefined,
          [],
          undefined,
        ),
      );

      renderWithQuery(<DepositDialog redirect={vi.fn()} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(1));
      expect(await screen.findByText('card declined')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(2));

      const calls = vi.mocked(createDeposit).mock.calls;
      expect(calls[1]?.[1]).not.toBe(calls[0]?.[1]);
      expect(await screen.findByText('card declined')).toBeTruthy();
    });

    it('reuses the key when retrying after a 5xx error', async () => {
      vi.mocked(createDeposit).mockRejectedValue(
        new ApiError(
          500,
          'INTERNAL_ERROR',
          'temporary failure',
          undefined,
          [],
          undefined,
        ),
      );

      renderWithQuery(<DepositDialog redirect={vi.fn()} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(1));

      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(2));

      const calls = vi.mocked(createDeposit).mock.calls;
      expect(calls[1]?.[1]).toBe(calls[0]?.[1]);
    });

    it('uses a new key when the card changes after a failed attempt', async () => {
      vi.mocked(createDeposit).mockRejectedValue(new NetworkError());

      renderWithQuery(<DepositDialog redirect={vi.fn()} />);
      await openWithCards();
      fireEvent.change(screen.getByLabelText('Amount (credits)'), {
        target: { value: '1000' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(1));

      await choosePayWith(/4444/);
      fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
      await waitFor(() => expect(createDeposit).toHaveBeenCalledTimes(2));

      const calls = vi.mocked(createDeposit).mock.calls;
      expect(calls[1]?.[1]).not.toBe(calls[0]?.[1]);
    });
  });
});
