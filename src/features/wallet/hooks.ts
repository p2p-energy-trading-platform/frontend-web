import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';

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
import type { Deposit, TransactionType, WithdrawalDestination } from './api';

// Every wallet query starts with this, so one invalidation refreshes them all.
const WALLET_KEY = ['wallet'] as const;

export const walletQueryOptions = queryOptions({
  queryKey: WALLET_KEY,
  queryFn: getWallet,
});

export const withdrawalsQueryOptions = queryOptions({
  queryKey: [...WALLET_KEY, 'withdrawals'] as const,
  queryFn: () => listWithdrawals(),
  select: (data) => data.withdrawals,
});

/** Rows per page of the transaction history. The table reserves room for this many. */
export const TRANSACTIONS_PAGE_SIZE = 8;

/*
 * One page of the wallet's history. Under the wallet key, so a deposit or withdrawal refreshes it.
 * The previous page stays on screen while the next one loads.
 */
export function useTransactions(
  type: TransactionType | undefined,
  cursor: string | undefined,
) {
  return useQuery({
    queryKey: [...WALLET_KEY, 'transactions', type ?? 'all', cursor ?? null],
    queryFn: () =>
      listTransactions({ type, cursor, limit: TRANSACTIONS_PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
}

export function useWallet() {
  return useQuery(walletQueryOptions);
}

export function useWithdrawals() {
  return useQuery(withdrawalsQueryOptions);
}

/*
 * The deposit being paid at Stripe. Kept in sessionStorage so it survives the redirect to Stripe
 * and back within the same tab.
 */
export const PENDING_DEPOSIT_KEY = 'gridx.pendingDepositId';

export function rememberPendingDeposit(depositId: string): void {
  sessionStorage.setItem(PENDING_DEPOSIT_KEY, depositId);
}

function forgetPendingDeposit(): void {
  sessionStorage.removeItem(PENDING_DEPOSIT_KEY);
}

export function useCreateDeposit() {
  return useMutation({
    mutationFn: ({
      amount,
      idempotencyKey,
      paymentMethodId,
    }: {
      amount: number;
      idempotencyKey: string;
      /** A saved card to charge at once, instead of opening Stripe Checkout. */
      paymentMethodId?: string;
    }) => createDeposit(amount, idempotencyKey, paymentMethodId),
  });
}

export type DepositReturnState =
  | 'idle'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'cancelled'
  /** The deposit couldn't be checked, so whether it was paid is unknown. */
  | 'unconfirmed';

/*
 * After Stripe sends the user back, waits for billing to credit the deposit, then refreshes the
 * balance. Billing credits it when Stripe's webhook arrives, usually within seconds.
 */
export function useDepositReturn(
  result: 'success' | 'cancelled' | undefined,
  pollMs = 3_000,
): { state: DepositReturnState; deposit?: Deposit } {
  const queryClient = useQueryClient();
  const [depositId] = useState(
    () => sessionStorage.getItem(PENDING_DEPOSIT_KEY) ?? undefined,
  );
  const tracking = result === 'success' && depositId !== undefined;

  const deposit = useQuery({
    queryKey: [...WALLET_KEY, 'deposit', depositId] as const,
    queryFn: () => getDeposit(depositId as string),
    enabled: tracking,
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' ? pollMs : false,
  });

  const status = deposit.data?.status;
  const settled = status !== undefined && status !== 'pending';

  useEffect(() => {
    if (result === 'cancelled') forgetPendingDeposit();
  }, [result]);

  useEffect(() => {
    if (!tracking || !settled) return;
    forgetPendingDeposit();
    if (status === 'completed')
      void queryClient.invalidateQueries({ queryKey: WALLET_KEY });
  }, [tracking, settled, status, queryClient]);

  if (result === 'cancelled' && depositId !== undefined)
    return { state: 'cancelled' };
  if (!tracking) return { state: 'idle' };
  // Without this, a failed check would show "adding your credits" forever.
  if (deposit.isError && deposit.data === undefined)
    return { state: 'unconfirmed' };
  if (status === 'completed')
    return { state: 'completed', deposit: deposit.data };
  if (settled) return { state: 'failed', deposit: deposit.data };
  return { state: 'waiting', deposit: deposit.data };
}

export function useRequestWithdrawal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      amount,
      destination,
      idempotencyKey,
    }: {
      amount: number;
      destination: WithdrawalDestination;
      idempotencyKey: string;
    }) => requestWithdrawal({ amount, destination }, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WALLET_KEY }),
  });
}

export function useCancelWithdrawal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (withdrawalId: string) => cancelWithdrawal(withdrawalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WALLET_KEY }),
  });
}

export const paymentMethodsQueryOptions = queryOptions({
  queryKey: [...WALLET_KEY, 'payment-methods'] as const,
  queryFn: listPaymentMethods,
  select: (data) => data.paymentMethods,
});

export function usePaymentMethods() {
  return useQuery(paymentMethodsQueryOptions);
}

export function useCreateCardSetupSession() {
  return useMutation({ mutationFn: createCardSetupSession });
}

export function useRemovePaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentMethodId: string) =>
      removePaymentMethod(paymentMethodId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: paymentMethodsQueryOptions.queryKey,
      }),
  });
}

export function useSetDefaultPaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentMethodId: string) =>
      setDefaultPaymentMethod(paymentMethodId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: paymentMethodsQueryOptions.queryKey,
      }),
  });
}
