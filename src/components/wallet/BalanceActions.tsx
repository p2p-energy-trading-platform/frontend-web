import { DepositDialog } from './DepositDialog';
import { WithdrawDialog } from './WithdrawDialog';

export function BalanceActions({
  available,
  canWithdraw,
}: {
  available: number;
  canWithdraw: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <DepositDialog />
      <WithdrawDialog available={canWithdraw ? available : 0} />
    </div>
  );
}
