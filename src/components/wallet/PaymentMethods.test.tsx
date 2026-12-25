// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '#/components/ui/toast';
import {
  createCardSetupSession,
  listPaymentMethods,
  removePaymentMethod,
  setDefaultPaymentMethod,
} from '#/features/wallet/api';
import type { PaymentMethod } from '#/features/wallet/api';
import { ApiError } from '#/lib/api-client';
import { PaymentMethods } from './PaymentMethods';
import { renderWithQuery } from './wallet-test-utils';

vi.mock('#/env', () => ({ env: { VITE_API_BASE_URL: 'http://api.test' } }));
vi.mock('#/features/wallet/api', async (importOriginal) => ({
  ...(await importOriginal()),
  listPaymentMethods: vi.fn(),
  createCardSetupSession: vi.fn(),
  removePaymentMethod: vi.fn(),
  setDefaultPaymentMethod: vi.fn(),
}));
vi.mock('#/components/ui/toast', () => ({
  toast: { add: vi.fn(() => 'toast-1'), update: vi.fn() },
}));

function card(overrides: Partial<PaymentMethod> = {}): PaymentMethod {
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

const VISA = card();
const MASTERCARD = card({
  id: 'pm_mc',
  brand: 'mastercard',
  last4: '4444',
  expMonth: 4,
  expYear: 2099,
  isDefault: false,
});

async function openMenu(last4: string) {
  fireEvent.click(
    await screen.findByRole('button', {
      name: `Options for card ending ${last4}`,
    }),
  );
}

async function chooseMenuItem(name: string) {
  const item = await screen.findByRole('menuitem', { name });
  fireEvent.click(item);
}

describe('PaymentMethods', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the saved cards from Stripe', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({
      paymentMethods: [VISA, MASTERCARD],
    });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);

    expect(await screen.findByText('•••• 4242')).toBeTruthy();
    expect(screen.getByText('•••• 4444')).toBeTruthy();
    expect(screen.getByText('Expires 09/99 · Deposit only')).toBeTruthy();
    expect(screen.getByText('Expires 04/99 · Deposit only')).toBeTruthy();
    expect(screen.getAllByText('Default')).toHaveLength(1);
  });

  it('marks expired cards and still allows them to be removed', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({
      paymentMethods: [
        card({
          id: 'pm_expired',
          expMonth: 1,
          expYear: 2000,
          isDefault: false,
        }),
      ],
    });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);

    expect(await screen.findByText('Expired')).toBeTruthy();
    await openMenu('4242');
    expect(
      await screen.findByRole('menuitem', { name: 'Remove card' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('menuitem', { name: 'Set as default' }),
    ).toBeNull();
  });

  it('shows a loading state, then an empty state when no card is saved', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [] });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);

    expect(screen.getByLabelText('Loading payment methods')).toBeTruthy();
    expect(await screen.findByText('No saved cards')).toBeTruthy();
  });

  it('offers a retry when the cards cannot be loaded', async () => {
    vi.mocked(listPaymentMethods)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({ paymentMethods: [VISA] });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);

    expect(await screen.findByText("Couldn't load your cards")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('•••• 4242')).toBeTruthy();
  });

  it("sends the user to Stripe's page to add a card", async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [] });
    vi.mocked(createCardSetupSession).mockResolvedValue({
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_setup',
    });
    const redirect = vi.fn();

    renderWithQuery(<PaymentMethods redirect={redirect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(redirect).toHaveBeenCalledWith(
        'https://checkout.stripe.com/c/pay/cs_setup',
      ),
    );
  });

  it('removes a card only after the user confirms', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({
      paymentMethods: [VISA, MASTERCARD],
    });
    vi.mocked(removePaymentMethod).mockResolvedValue(undefined);

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);
    await openMenu('4444');
    await chooseMenuItem('Remove card');

    expect(
      await screen.findByRole('heading', {
        name: 'Remove card ending 4444?',
      }),
    ).toBeTruthy();
    expect(removePaymentMethod).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove card' }));

    await waitFor(() =>
      expect(toast.add).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          title: 'Card ending 4444 removed',
        }),
      ),
    );
    expect(vi.mocked(removePaymentMethod).mock.calls[0]?.[0]).toBe('pm_mc');
  });

  it('keeps the card when the user changes their mind', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [VISA] });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);
    await openMenu('4242');
    await chooseMenuItem('Remove card');
    fireEvent.click(await screen.findByRole('button', { name: 'Keep card' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Remove card ending 4242?' }),
      ).toBeNull(),
    );
    expect(removePaymentMethod).not.toHaveBeenCalled();
  });

  it('makes a card the default from its menu', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({
      paymentMethods: [VISA, MASTERCARD],
    });
    vi.mocked(setDefaultPaymentMethod).mockResolvedValue(undefined);

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);
    await openMenu('4444');
    await chooseMenuItem('Set as default');

    await waitFor(() =>
      expect(vi.mocked(setDefaultPaymentMethod).mock.calls[0]?.[0]).toBe(
        'pm_mc',
      ),
    );
    await waitFor(() => expect(listPaymentMethods).toHaveBeenCalledTimes(2));
  });

  it('does not offer "Set as default" for the default card', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [VISA] });

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);
    await openMenu('4242');

    expect(
      await screen.findByRole('menuitem', { name: 'Remove card' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('menuitem', { name: 'Set as default' }),
    ).toBeNull();
  });

  it('reports a failed removal', async () => {
    vi.mocked(listPaymentMethods).mockResolvedValue({ paymentMethods: [VISA] });
    vi.mocked(removePaymentMethod).mockRejectedValue(
      new ApiError(
        404,
        'NOT_FOUND',
        'payment method not found',
        undefined,
        [],
        undefined,
      ),
    );

    renderWithQuery(<PaymentMethods redirect={vi.fn()} />);
    await openMenu('4242');
    await chooseMenuItem('Remove card');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove card' }));

    await waitFor(() =>
      expect(toast.add).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          title: "Couldn't remove the card",
        }),
      ),
    );
  });
});
