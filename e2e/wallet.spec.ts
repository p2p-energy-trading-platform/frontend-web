import { APP_ORIGIN, expect, test } from './fixtures';
import type { MockApi } from './fixtures';

const DEPOSIT_ID = '11111111-1111-4111-8111-111111111111';
const WITHDRAWAL_ID = '22222222-2222-4222-8222-222222222222';
const NOW = '2026-11-29T10:00:00.000Z';

// Amounts are minor units: 100 units = 1 credit.
function wallet(available: number, reserved = 0) {
  return {
    walletId: '33333333-3333-4333-8333-333333333333',
    userId: '00000000-0000-4000-8000-000000000001',
    available,
    reserved,
    total: available + reserved,
    status: 'active',
    updatedAt: NOW,
  };
}

function withdrawal(status: string) {
  return {
    withdrawalId: WITHDRAWAL_ID,
    amount: 25_000,
    status,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

const pendingWithdrawalRow = {
  id: `pending-${WITHDRAWAL_ID}`,
  type: 'withdrawal',
  status: 'pending',
  amount: -25_000,
  balanceAfter: null,
  reference: WITHDRAWAL_ID,
  createdAt: NOW,
};

function mockWallet(api: MockApi, available: number, reserved = 0) {
  api.on('GET', '/api/v1/wallet', { body: wallet(available, reserved) });
}

const visa = {
  id: 'pm_visa',
  brand: 'visa',
  last4: '4242',
  expMonth: 9,
  expYear: 2027,
  isDefault: true,
};

function mockCards(api: MockApi, paymentMethods: Array<typeof visa>) {
  api.on('GET', '/api/v1/wallet/payment-methods', {
    body: { paymentMethods },
  });
}

test.describe('Wallet', () => {
  test.beforeEach(({ api }) => {
    api.signIn();
    api.on('GET', '/api/v1/wallet/transactions', {
      body: { items: [], nextCursor: null },
    });
    api.on('GET', '/api/v1/wallet/withdrawals', { body: { withdrawals: [] } });
    mockCards(api, []);
  });

  test('shows the real balance', async ({ page, api }) => {
    mockWallet(api, 100_000, 25_000);
    await page.goto('/wallet');

    await expect(page.getByText('1,000.00 credits').first()).toBeVisible();
    await expect(page.getByText('250.00 credits').first()).toBeVisible();
    await expect(page.getByText('1,250.00 credits').first()).toBeVisible();
  });

  test('shows the transaction history and filters it by type', async ({
    page,
    api,
  }) => {
    mockWallet(api, 75_000, 25_000);
    api.on('GET', '/api/v1/wallet/transactions', (route) => {
      const type = new URL(route.request().url()).searchParams.get('type');
      return {
        body: {
          items:
            type === 'deposit'
              ? []
              : [
                  pendingWithdrawalRow,
                  {
                    id: 'entry-1',
                    type: 'deposit',
                    status: 'completed',
                    amount: 100_000,
                    balanceAfter: 100_000,
                    reference: DEPOSIT_ID,
                    createdAt: NOW,
                  },
                ],
          nextCursor: null,
        },
      };
    });

    await page.goto('/wallet');

    const table = page.getByRole('table');
    await expect(table.getByText('-250.00')).toBeVisible();
    await expect(table.getByText('Pending')).toBeVisible();
    await expect(table.getByText('+1,000.00')).toBeVisible();
    await expect(table.getByText('Completed')).toBeVisible();

    await page.getByRole('combobox', { name: 'Filter transactions' }).click();
    await page.getByRole('option', { name: 'Deposits', exact: true }).click();

    await expect(page.getByText('No deposits yet')).toBeVisible();
  });

  test('deposits through Stripe Checkout and shows the new balance on return', async ({
    page,
    api,
  }) => {
    mockWallet(api, 0);
    // Stands in for Stripe: Checkout sends the user straight back as paid.
    api.on('POST', '/api/v1/wallet/deposits', {
      status: 201,
      body: {
        depositId: DEPOSIT_ID,
        status: 'pending',
        amount: 100_000,
        chargeCurrency: 'lkr',
        chargeAmount: 100_000,
        createdAt: NOW,
        checkoutUrl: `${APP_ORIGIN}/wallet?deposit=success`,
      },
    });
    api.on('GET', `/api/v1/wallet/deposits/${DEPOSIT_ID}`, () => {
      mockWallet(api, 100_000);
      return {
        body: {
          depositId: DEPOSIT_ID,
          status: 'completed',
          amount: 100_000,
          chargeCurrency: 'lkr',
          chargeAmount: 100_000,
          createdAt: NOW,
        },
      };
    });

    await page.goto('/wallet');
    await page.getByRole('button', { name: 'Deposit' }).click();
    await page.getByLabel('Amount (credits)').fill('1000');
    await page.getByRole('button', { name: 'Continue to payment' }).click();

    await expect(
      page.getByText('1,000.00 credits added to your wallet'),
    ).toBeVisible();
    await expect(page.getByText('1,000.00 credits').first()).toBeVisible();
    expect(
      api.requests.find(({ path }) => path === '/api/v1/wallet/deposits')?.body,
    ).toEqual({ amount: 100_000 });
  });

  test('pays with a saved card in one click', async ({ page, api }) => {
    mockWallet(api, 0);
    mockCards(api, [visa]);
    // Charged at once: no Stripe page, the webhook credits it moments later.
    api.on('POST', '/api/v1/wallet/deposits', {
      status: 201,
      body: {
        depositId: DEPOSIT_ID,
        status: 'pending',
        amount: 100_000,
        chargeCurrency: 'lkr',
        chargeAmount: 100_000,
        createdAt: NOW,
      },
    });
    api.on('GET', `/api/v1/wallet/deposits/${DEPOSIT_ID}`, () => {
      mockWallet(api, 100_000);
      return {
        body: {
          depositId: DEPOSIT_ID,
          status: 'completed',
          amount: 100_000,
          chargeCurrency: 'lkr',
          chargeAmount: 100_000,
          createdAt: NOW,
        },
      };
    });

    await page.goto('/wallet');
    await page.getByRole('button', { name: 'Deposit' }).click();
    await expect(
      page.getByRole('combobox', { name: 'Pay with' }),
    ).toContainText('4242');
    await page.getByLabel('Amount (credits)').fill('1000');
    await page.getByRole('button', { name: 'Pay now' }).click();

    await expect(
      page.getByText('1,000.00 credits added to your wallet'),
    ).toBeVisible();
    expect(
      api.requests.find(({ path }) => path === '/api/v1/wallet/deposits')?.body,
    ).toEqual({ amount: 100_000, paymentMethodId: 'pm_visa' });
  });

  test('adds a card on Stripe, then removes it', async ({ page, api }) => {
    mockWallet(api, 0);
    // Stands in for Stripe: the setup page sends the user straight back with the card saved.
    api.on('POST', '/api/v1/wallet/payment-methods/setup-session', () => {
      mockCards(api, [visa]);
      return {
        status: 201,
        body: { checkoutUrl: `${APP_ORIGIN}/wallet?card=added` },
      };
    });
    api.on('DELETE', '/api/v1/wallet/payment-methods/pm_visa', () => {
      mockCards(api, []);
      return { status: 204 };
    });

    await page.goto('/wallet');
    await expect(page.getByText('No saved cards')).toBeVisible();
    await page.getByRole('button', { name: 'Add' }).click();

    await expect(page.getByText('Card saved')).toBeVisible();
    await expect(page.getByText('•••• 4242')).toBeVisible();

    await page
      .getByRole('button', { name: 'Options for card ending 4242' })
      .click();
    await page.getByRole('menuitem', { name: 'Remove card' }).click();
    await page.getByRole('button', { name: 'Remove card' }).click();

    await expect(page.getByText('Card ending 4242 removed')).toBeVisible();
    await expect(page.getByText('No saved cards')).toBeVisible();
  });

  test('requests a withdrawal, shows it pending and cancels it', async ({
    page,
    api,
  }) => {
    mockWallet(api, 100_000);
    api.on('POST', '/api/v1/wallet/withdrawals', () => {
      mockWallet(api, 75_000, 25_000);
      api.on('GET', '/api/v1/wallet/transactions', {
        body: { items: [pendingWithdrawalRow], nextCursor: null },
      });
      api.on('GET', '/api/v1/wallet/withdrawals', {
        body: { withdrawals: [withdrawal('pending')] },
      });
      return { status: 201, body: withdrawal('pending') };
    });
    api.on('POST', `/api/v1/wallet/withdrawals/${WITHDRAWAL_ID}/cancel`, () => {
      mockWallet(api, 100_000);
      // A cancelled withdrawal moved no money, so it leaves the history.
      api.on('GET', '/api/v1/wallet/transactions', {
        body: { items: [], nextCursor: null },
      });
      api.on('GET', '/api/v1/wallet/withdrawals', {
        body: { withdrawals: [withdrawal('cancelled')] },
      });
      return { body: withdrawal('cancelled') };
    });

    await page.goto('/wallet');
    await page.getByRole('button', { name: 'Withdraw' }).click();
    await page.getByLabel('Amount (credits)').fill('250');
    await page.getByLabel('Account holder name').fill('Aisha Rahman');
    await page.getByRole('combobox', { name: 'Bank' }).click();
    await page
      .getByRole('option', { name: 'Bank of Ceylon', exact: true })
      .click();
    await page.getByLabel('Account number').fill('1234567890');
    await page.getByRole('button', { name: 'Review withdrawal' }).click();
    await page.getByRole('button', { name: 'Confirm withdrawal' }).click();

    await expect(page.getByText('Withdrawal requested.')).toBeVisible();
    await expect(page.getByRole('table').getByText('-250.00')).toBeVisible();
    await expect(page.getByText('Pending', { exact: true })).toHaveCount(2);
    await expect(page.getByText('750.00 credits').first()).toBeVisible();

    await page.getByRole('button', { name: 'Cancel withdrawal' }).click();

    await expect(page.getByText('Withdrawal cancelled.')).toBeVisible();
    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(page.getByText('No transactions yet')).toBeVisible();
    await expect(page.getByText('1,000.00 credits').first()).toBeVisible();
  });

  test('refuses a withdrawal above the available balance', async ({
    page,
    api,
  }) => {
    mockWallet(api, 10_000);
    await page.goto('/wallet');
    await page.getByRole('button', { name: 'Withdraw' }).click();
    await page.getByLabel('Amount (credits)').fill('500');
    await page.getByLabel('Account holder name').fill('Aisha Rahman');
    await page.getByRole('combobox', { name: 'Bank' }).click();
    await page
      .getByRole('option', { name: 'Bank of Ceylon', exact: true })
      .click();
    await page.getByLabel('Account number').fill('1234567890');
    await page.getByRole('button', { name: 'Review withdrawal' }).click();

    await expect(
      page.getByText('You have 100.00 credits available'),
    ).toBeVisible();
    expect(
      api.requests.filter(
        ({ method, path }) =>
          method === 'POST' && path === '/api/v1/wallet/withdrawals',
      ),
    ).toHaveLength(0);
  });
});
