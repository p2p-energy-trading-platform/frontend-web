import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert';
import { Button } from '#/components/ui/button';
import { Card, CardContent } from '#/components/ui/card';
import { Skeleton } from '#/components/ui/skeleton';
import { useWallet } from '#/features/wallet/hooks';
import { formatCredits } from '#/features/wallet/money';
import { BalanceActions } from './BalanceActions';
import { BalanceMetrics } from './BalanceMetrics';
import { BalanceOverview } from './BalanceOverview';

export function BalanceHero() {
  const wallet = useWallet();

  if (wallet.isPending) {
    return (
      <Card className="p-5" aria-busy="true" aria-label="Loading balance">
        <CardContent className="flex flex-col gap-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (wallet.isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Your balance couldn't be loaded</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          {wallet.error.message}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void wallet.refetch()}
          >
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const { available, reserved, total, status } = wallet.data;
  const active = status === 'active';

  return (
    <Card className="p-5">
      <CardContent className="flex flex-col gap-5">
        <BalanceOverview
          available={formatCredits(available)}
          creditNote={
            active
              ? 'Credits are bought with a card through Stripe. Amounts reserved for open orders and pending withdrawals are shown separately.'
              : `This wallet is ${status}. You can still see your balance, but you can't withdraw. Contact support for help.`
          }
        />

        <BalanceMetrics
          reserved={formatCredits(reserved)}
          total={formatCredits(total)}
        />

        <BalanceActions available={available} canWithdraw={active} />
      </CardContent>
    </Card>
  );
}
