import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback } from 'react';

import { BalanceHero } from '#/components/wallet/BalanceHero';
import { CardReturnStatus } from '#/components/wallet/CardReturnStatus';
import { DepositReturnStatus } from '#/components/wallet/DepositReturnStatus';
import { PaymentMethods } from '#/components/wallet/PaymentMethods.tsx';
import { PendingWithdrawals } from '#/components/wallet/PendingWithdrawals';
import { TransactionHistory } from '#/components/wallet/TransactionHistory';

export default function WalletView() {
  const { deposit, card } = useSearch({ from: '/_authenticated/wallet' });
  const navigate = useNavigate();
  const clearStripeReturn = useCallback(
    () => void navigate({ to: '/wallet', search: {}, replace: true }),
    [navigate],
  );

  return (
    <main className="mx-auto flex w-full flex-col gap-5 p-6">
      <DepositReturnStatus result={deposit} onSettled={clearStripeReturn} />
      <CardReturnStatus result={card} onSettled={clearStripeReturn} />

      <BalanceHero />

      <PendingWithdrawals />

      <div className="flex w-full flex-col gap-7 lg:flex-row">
        <TransactionHistory />
        <PaymentMethods />
      </div>
    </main>
  );
}
