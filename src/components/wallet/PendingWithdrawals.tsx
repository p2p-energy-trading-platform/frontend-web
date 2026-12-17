import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import { Card, CardContent } from '#/components/ui/card';
import { toast } from '#/components/ui/toast';
import type { WithdrawalStatus } from '#/features/wallet/api';
import { useCancelWithdrawal, useWithdrawals } from '#/features/wallet/hooks';
import { formatCredits } from '#/features/wallet/money';

const STATUS_LABELS: Record<WithdrawalStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  paid: 'Paid',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

const STATUS_VARIANTS: Record<
  WithdrawalStatus,
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  pending: 'default',
  approved: 'secondary',
  paid: 'secondary',
  rejected: 'destructive',
  cancelled: 'outline',
  failed: 'destructive',
};

export function PendingWithdrawals() {
  const withdrawals = useWithdrawals();
  const cancel = useCancelWithdrawal();

  if (!withdrawals.data || withdrawals.data.length === 0) return null;

  return (
    <Card className="p-5">
      <CardContent className="flex flex-col gap-4">
        <div>
          <h2 className="text-heading-4 font-semibold">Withdrawals</h2>
          <p className="text-caption text-text-secondary">
            Pending withdrawals are reviewed before they're paid. You can cancel
            one while it's pending.
          </p>
        </div>

        <ul className="flex flex-col divide-y">
          {withdrawals.data.map((withdrawal) => (
            <li
              key={withdrawal.withdrawalId}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="flex flex-col">
                <span className="font-semibold">
                  {formatCredits(withdrawal.amount)}
                </span>
                <span className="text-caption text-text-secondary">
                  {new Date(withdrawal.createdAt).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant={STATUS_VARIANTS[withdrawal.status]}>
                  {STATUS_LABELS[withdrawal.status]}
                </Badge>
                {withdrawal.status === 'pending' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={cancel.isPending}
                    onClick={() =>
                      cancel.mutate(withdrawal.withdrawalId, {
                        onSuccess: () =>
                          toast.add({
                            type: 'success',
                            title: 'Withdrawal cancelled.',
                          }),
                        onError: (error) =>
                          toast.add({
                            type: 'error',
                            title: "Couldn't cancel the withdrawal",
                            description: error.message,
                          }),
                      })
                    }
                  >
                    Cancel withdrawal
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
