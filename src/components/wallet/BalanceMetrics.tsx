import { Lock, Wallet } from 'lucide-react';

import { BalanceMetricCard } from './BalanceMetricCard';

export function BalanceMetrics({
  reserved,
  total,
}: {
  reserved: string;
  total: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <BalanceMetricCard
        icon={Lock}
        title="RESERVED"
        amount={reserved}
        description="Open orders and pending withdrawals"
      />

      <BalanceMetricCard
        icon={Wallet}
        title="TOTAL"
        amount={total}
        description="Available plus reserved"
      />
    </div>
  );
}
