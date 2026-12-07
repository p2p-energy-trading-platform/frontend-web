export interface WalletTransaction {
  title: string;
  date: string;
  amount: string;
  type: 'buy' | 'sell';
}
