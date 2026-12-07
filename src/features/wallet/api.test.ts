import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cancelWithdrawal,
  createCardSetupSession,
  createDeposit,
  getDeposit,
  getWallet,
  listPaymentMethods,
  listTransactions,
  listWithdrawals,
  removePaymentMethod,
  requestWithdrawal,
  setDefaultPaymentMethod,
} from './api';

vi.mock('#/env', () => ({
  env: { VITE_API_BASE_URL: 'http://api.test' },
}));

const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function call(index = 0) {
  const [url, init] = fetchMock.mock.calls[index] ?? [];
  const headers = new Headers(init?.headers);
  return {
    url: new URL(String(url)),
    method: init?.method ?? 'GET',
    body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    idempotencyKey: headers.get('idempotency-key'),
  };
}

describe('wallet API', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('gets the wallet', async () => {
    await getWallet();

    expect(call().url.pathname).toBe('/api/v1/wallet');
  });

  it('creates a deposit with an idempotency key', async () => {
    await createDeposit(100_000, 'key-00000001');

    expect(call()).toMatchObject({
      method: 'POST',
      body: { amount: 100_000 },
      idempotencyKey: 'key-00000001',
    });
    expect(call().url.pathname).toBe('/api/v1/wallet/deposits');
  });

  it('lists the newest transactions of every type', async () => {
    await listTransactions({});

    expect(call().url.pathname).toBe('/api/v1/wallet/transactions');
    expect(Object.fromEntries(call().url.searchParams)).toEqual({
      limit: '20',
    });
  });

  it('lists a later page of one type', async () => {
    await listTransactions({ type: 'trade', cursor: 'abc+/=', limit: 50 });

    expect(Object.fromEntries(call().url.searchParams)).toEqual({
      limit: '50',
      type: 'trade',
      cursor: 'abc+/=',
    });
  });

  it('gets a deposit by id', async () => {
    await getDeposit('d-1');

    expect(call().url.pathname).toBe('/api/v1/wallet/deposits/d-1');
  });

  it('requests a withdrawal with the bank details and an idempotency key', async () => {
    const destination = {
      accountHolderName: 'A',
      bankName: 'B',
      accountNumber: '1234',
    };

    await requestWithdrawal({ amount: 5_000, destination }, 'key-00000002');

    expect(call()).toMatchObject({
      method: 'POST',
      body: { amount: 5_000, destination },
      idempotencyKey: 'key-00000002',
    });
    expect(call().url.pathname).toBe('/api/v1/wallet/withdrawals');
  });

  it('lists withdrawals', async () => {
    await listWithdrawals();

    expect(call().url.pathname).toBe('/api/v1/wallet/withdrawals');
    expect(call().url.searchParams.get('limit')).toBe('20');
  });

  it('cancels a withdrawal', async () => {
    await cancelWithdrawal('w-1');

    expect(call()).toMatchObject({ method: 'POST' });
    expect(call().url.pathname).toBe('/api/v1/wallet/withdrawals/w-1/cancel');
  });
  it('charges a saved card when one is given', async () => {
    await createDeposit(100_000, 'key-00000001', 'pm_123');

    expect(call()).toMatchObject({
      method: 'POST',
      body: { amount: 100_000, paymentMethodId: 'pm_123' },
    });
  });

  it('lists the saved cards', async () => {
    await listPaymentMethods();

    expect(call().url.pathname).toBe('/api/v1/wallet/payment-methods');
  });

  it("opens Stripe's page for adding a card", async () => {
    await createCardSetupSession();

    expect(call()).toMatchObject({ method: 'POST', body: undefined });
    expect(call().url.pathname).toBe(
      '/api/v1/wallet/payment-methods/setup-session',
    );
  });

  it('removes a card', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(removePaymentMethod('pm_123')).resolves.toBeUndefined();
    expect(call().method).toBe('DELETE');
    expect(call().url.pathname).toBe('/api/v1/wallet/payment-methods/pm_123');
  });

  it('makes a card the default', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await setDefaultPaymentMethod('pm_123');

    expect(call().method).toBe('PUT');
    expect(call().url.pathname).toBe(
      '/api/v1/wallet/payment-methods/pm_123/default',
    );
  });
});
