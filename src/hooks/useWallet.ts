import { walletBalance, walletTransactions } from '#/data/wallet';

export function useWallet() {
  return {
    source: 'demo' as const,
    balance: walletBalance,
    transactions: walletTransactions,
  };
}
