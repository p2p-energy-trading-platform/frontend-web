import { apiRequest } from '#/lib/api-client';

// All amounts are whole minor units: 1 credit = 100 units.

export type WalletStatus = 'active' | 'frozen' | 'closed';

export interface Wallet {
  walletId: string;
  userId: string;
  available: number;
  reserved: number;
  total: number;
  status: WalletStatus;
  updatedAt: string;
}

export type DepositStatus =
  'pending' | 'completed' | 'failed' | 'expired' | 'refunded' | 'disputed';

export interface Deposit {
  depositId: string;
  status: DepositStatus;
  amount: number;
  /** What Stripe charges: billing decides the currency. */
  chargeCurrency: string;
  chargeAmount: number;
  expiresAt?: string;
  createdAt: string;
  /** Only on a newly created deposit: Stripe's hosted payment page. */
  checkoutUrl?: string;
}

export type WithdrawalStatus =
  'pending' | 'approved' | 'paid' | 'rejected' | 'cancelled' | 'failed';

export interface Withdrawal {
  withdrawalId: string;
  amount: number;
  status: WithdrawalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WithdrawalDestination {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
}

export function getWallet() {
  return apiRequest<Wallet>('/api/v1/wallet');
}

/**
 * With a saved card the deposit is charged at once and has no checkoutUrl, unless the bank asks
 * for 3-D Secure: then checkoutUrl is the bank's page.
 */
export function createDeposit(
  amount: number,
  idempotencyKey: string,
  paymentMethodId?: string,
) {
  return apiRequest<Deposit>('/api/v1/wallet/deposits', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(
      paymentMethodId === undefined ? { amount } : { amount, paymentMethodId },
    ),
  });
}

export function getDeposit(depositId: string) {
  return apiRequest<Deposit>(
    `/api/v1/wallet/deposits/${encodeURIComponent(depositId)}`,
  );
}

export function requestWithdrawal(
  input: { amount: number; destination: WithdrawalDestination },
  idempotencyKey: string,
) {
  return apiRequest<Withdrawal>('/api/v1/wallet/withdrawals', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(input),
  });
}

export function listWithdrawals(limit = 20) {
  return apiRequest<{ withdrawals: Array<Withdrawal> }>(
    `/api/v1/wallet/withdrawals?limit=${limit}`,
  );
}

export type TransactionType = 'deposit' | 'withdrawal' | 'trade' | 'adjustment';

/** One entry in the wallet's history. Pending ones haven't moved money yet. */
export interface Transaction {
  id: string;
  type: TransactionType;
  status: 'pending' | 'completed';
  /** Signed: positive into the wallet. */
  amount: number;
  /** The wallet total after this entry; null while pending. */
  balanceAfter: number | null;
  /** The deposit, withdrawal or trade id. */
  reference: string;
  createdAt: string;
}

export interface TransactionPage {
  items: Array<Transaction>;
  /** Pass back to get the next, older page; null on the last page. */
  nextCursor: string | null;
}

export function listTransactions({
  type,
  cursor,
  limit = 20,
}: {
  type?: TransactionType;
  cursor?: string;
  limit?: number;
}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (type) query.set('type', type);
  if (cursor) query.set('cursor', cursor);
  return apiRequest<TransactionPage>(`/api/v1/wallet/transactions?${query}`);
}

export function cancelWithdrawal(withdrawalId: string) {
  return apiRequest<Withdrawal>(
    `/api/v1/wallet/withdrawals/${encodeURIComponent(withdrawalId)}/cancel`,
    { method: 'POST' },
  );
}

/** A card saved with Stripe. The card details themselves stay with Stripe. */
export interface PaymentMethod {
  id: string;
  /** Stripe's brand name, such as visa, mastercard or amex. */
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export function listPaymentMethods() {
  return apiRequest<{ paymentMethods: Array<PaymentMethod> }>(
    '/api/v1/wallet/payment-methods',
  );
}

/** Stripe's page for adding a card. It sends the user back to /wallet?card=added. */
export function createCardSetupSession() {
  return apiRequest<{ checkoutUrl: string }>(
    '/api/v1/wallet/payment-methods/setup-session',
    { method: 'POST' },
  );
}

export function removePaymentMethod(paymentMethodId: string) {
  return apiRequest<undefined>(
    `/api/v1/wallet/payment-methods/${encodeURIComponent(paymentMethodId)}`,
    { method: 'DELETE' },
  );
}

export function setDefaultPaymentMethod(paymentMethodId: string) {
  return apiRequest<undefined>(
    `/api/v1/wallet/payment-methods/${encodeURIComponent(paymentMethodId)}/default`,
    { method: 'PUT' },
  );
}
