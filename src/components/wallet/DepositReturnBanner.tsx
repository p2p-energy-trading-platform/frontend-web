import { CheckCircle2, Clock, XCircle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert';
import { Button } from '#/components/ui/button';
import { useDepositReturn } from '#/features/wallet/hooks';
import { formatCharge, formatCredits } from '#/features/wallet/money';

export type DepositResult = 'success' | 'cancelled';

export function DepositReturnBanner({
  result,
  onDismiss,
}: {
  result: DepositResult | undefined;
  onDismiss: () => void;
}) {
  const { state, deposit } = useDepositReturn(result);

  if (state === 'idle') return null;

  const dismiss = (
    <Button variant="ghost" size="sm" onClick={onDismiss}>
      Dismiss
    </Button>
  );

  if (state === 'waiting') {
    return (
      <Alert>
        <Clock />
        <AlertTitle>Payment received. Adding your credits…</AlertTitle>
        <AlertDescription>
          This usually takes a few seconds. Your balance will update by itself.
        </AlertDescription>
      </Alert>
    );
  }

  if (state === 'unconfirmed') {
    return (
      <Alert>
        <Clock />
        <AlertTitle>We couldn't check your payment</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          If you paid, your credits are added once Stripe confirms it.
          {dismiss}
        </AlertDescription>
      </Alert>
    );
  }

  if (state === 'completed' && deposit) {
    return (
      <Alert>
        <CheckCircle2 />
        <AlertTitle>
          {formatCredits(deposit.amount)} added to your wallet
        </AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          You paid {formatCharge(deposit.chargeAmount, deposit.chargeCurrency)}.
          {dismiss}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive">
      <XCircle />
      <AlertTitle>
        {state === 'cancelled'
          ? 'Payment cancelled'
          : "The payment didn't go through"}
      </AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        No credits were added.{dismiss}
      </AlertDescription>
    </Alert>
  );
}
