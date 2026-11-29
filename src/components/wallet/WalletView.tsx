import { useNavigate, useSearch } from '@tanstack/react-router';

import { BalanceHero } from '#/components/wallet/BalanceHero';
import { DepositReturnBanner } from '#/components/wallet/DepositReturnBanner';
import { PaymentMethods } from '#/components/wallet/PaymentMethods.tsx';
import { PendingWithdrawals } from '#/components/wallet/PendingWithdrawals';
import { TransactionHistory } from '#/components/wallet/TransactionHistory';

export default function WalletView() {
  const { deposit } = useSearch({ from: '/_authenticated/wallet' });
  const navigate = useNavigate();

  return (
    <main className="mx-auto flex w-full flex-col gap-5 p-6">
      <DepositReturnBanner
        result={deposit}
        onDismiss={() =>
          void navigate({ to: '/wallet', search: {}, replace: true })
        }
      />

      <BalanceHero />

      <PendingWithdrawals />

      <div className="flex w-full flex-col gap-7 lg:flex-row">
        <TransactionHistory />
        <PaymentMethods />
      </div>
    </main>
  );
}
