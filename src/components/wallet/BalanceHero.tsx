import { AlertTriangle } from 'lucide-react';

import { Button } from '#/components/ui/button';
import { Card, CardContent } from '#/components/ui/card';
import { EmptyState } from '#/components/ui/empty-state';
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
      <Card className="p-5">
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load your balance"
          description="Something went wrong while loading your wallet."
          action={
            <Button variant="outline" onClick={() => void wallet.refetch()}>
              Retry
            </Button>
          }
        />
      </Card>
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
