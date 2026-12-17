import { useEffect, useRef } from 'react';

import { toast } from '#/components/ui/toast';
import type { Deposit } from '#/features/wallet/api';
import { useDepositReturn } from '#/features/wallet/hooks';
import type { DepositReturnState } from '#/features/wallet/hooks';
import { formatCharge, formatCredits } from '#/features/wallet/money';

export type DepositResult = 'success' | 'cancelled';

type Outcome = Exclude<DepositReturnState, 'idle' | 'waiting'>;

function outcomeToast(state: Outcome, deposit: Deposit | undefined) {
  switch (state) {
    case 'completed':
      return {
        type: 'success',
        title: deposit
          ? `${formatCredits(deposit.amount)} added to your wallet`
          : 'Credits added to your wallet',
        description: deposit
          ? `You paid ${formatCharge(deposit.chargeAmount, deposit.chargeCurrency)}.`
          : undefined,
      };
    case 'unconfirmed':
      return {
        type: 'warning',
        title: "We couldn't confirm your payment yet",
        description:
          'If you paid, your credits are added once Stripe confirms it.',
      };
    case 'cancelled':
      return {
        type: 'info',
        title: 'Payment cancelled',
        description: 'No credits were added.',
      };
    case 'failed':
      return {
        type: 'error',
        title: "The payment didn't go through",
        description: 'No credits were added.',
      };
  }
}

/*
 * Reports a Stripe Checkout return through the app's toasts: a quiet "Checking your payment…"
 * toast while billing confirms the deposit, then the confirmed outcome in its place.
 */
export function DepositReturnStatus({
  result,
  onSettled,
}: {
  result: DepositResult | undefined;
  /** Called once the outcome is shown, to clear the return marker from the URL. */
  onSettled: () => void;
}) {
  const { state, deposit } = useDepositReturn(result);
  const pendingToast = useRef<string | undefined>(undefined);
  const reported = useRef<DepositReturnState>('idle');

  useEffect(() => {
    if (state === 'idle' || state === reported.current) return;
    reported.current = state;

    if (state === 'waiting') {
      pendingToast.current = toast.add({
        type: 'loading',
        title: 'Checking your payment…',
        priority: 'low',
        timeout: 0,
      });
      return;
    }

    const outcome = { ...outcomeToast(state, deposit), timeout: 5000 };
    if (pendingToast.current) {
      toast.update(pendingToast.current, outcome);
      pendingToast.current = undefined;
    } else {
      toast.add(outcome);
    }
    onSettled();
  }, [state, deposit, onSettled]);

  return null;
}
