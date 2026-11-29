import WalletView from '#/components/wallet/WalletView';
import { createFileRoute } from '@tanstack/react-router';

import type { DepositResult } from '#/components/wallet/DepositReturnBanner';

interface WalletSearch {
  // Set by Stripe Checkout when it sends the user back.
  deposit?: DepositResult;
}

export const Route = createFileRoute('/_authenticated/wallet')({
  validateSearch: (search: Record<string, unknown>): WalletSearch =>
    search.deposit === 'success' || search.deposit === 'cancelled'
      ? { deposit: search.deposit }
      : {},
  component: WalletView,
});
