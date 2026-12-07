import WalletView from '#/components/wallet/WalletView';
import { createFileRoute } from '@tanstack/react-router';

import type { CardResult } from '#/components/wallet/CardReturnStatus';
import type { DepositResult } from '#/components/wallet/DepositReturnStatus';

interface WalletSearch {
  // Set by Stripe when it sends the user back from paying.
  deposit?: DepositResult;
  // Set by Stripe when it sends the user back from adding a card.
  card?: CardResult;
}

export const Route = createFileRoute('/_authenticated/wallet')({
  validateSearch: (search: Record<string, unknown>): WalletSearch => ({
    ...(search.deposit === 'success' || search.deposit === 'cancelled'
      ? { deposit: search.deposit }
      : {}),
    ...(search.card === 'added' || search.card === 'cancelled'
      ? { card: search.card }
      : {}),
  }),
  component: WalletView,
});
