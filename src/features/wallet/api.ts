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

export function createDeposit(amount: number, idempotencyKey: string) {
  return apiRequest<Deposit>('/api/v1/wallet/deposits', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ amount }),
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

export function cancelWithdrawal(withdrawalId: string) {
  return apiRequest<Withdrawal>(
    `/api/v1/wallet/withdrawals/${encodeURIComponent(withdrawalId)}/cancel`,
    { method: 'POST' },
  );
}
