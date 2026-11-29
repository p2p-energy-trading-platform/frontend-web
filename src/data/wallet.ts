import { CURRENCY_CODE, formatAed } from '#/data/currency';
import type {
  BankAccount,
  PaymentCard,
  WalletTransaction,
} from '#/components/wallet/payment-types';

export const walletBalance = {
  available: formatAed(284.5),
  creditNote: `1 GridX credit = ${formatAed(1)} · balance shown in ${CURRENCY_CODE}`,
  pending: formatAed(7.74),
  reserved: formatAed(2.13),
  lifetimeIn: formatAed(1284.5),
  verificationNote:
    'Bank accounts are verified with two small test deposits. Verification usually takes 1–2 business days.',
};

export const paymentCards: Array<PaymentCard> = [
  {
    id: 'c1',
    last4: '4821',
    brand: 'visa',
    expiry: '09/27',
    verified: true,
    isDefault: true,
  },
  {
    id: 'c2',
    last4: '3802',
    brand: 'mastercard',
    expiry: '04/28',
    verified: true,
    isDefault: false,
  },
  {
    id: 'c3',
    last4: '1007',
    brand: 'amex',
    expiry: '11/27',
    verified: true,
    isDefault: false,
  },
  {
    id: 'c4',
    last4: '6650',
    brand: 'visa',
    expiry: '02/29',
    verified: false,
    isDefault: false,
  },
];

export const bankAccounts: Array<BankAccount> = [
  {
    id: 'b1',
    bankName: 'Bank of Ceylon',
    maskedIban: '•••• •••• 3917',
    last4: '3917',
    verified: true,
    verifiedAt: '12 May 2026',
    isDefault: true,
  },
  {
    id: 'b2',
    bankName: 'Commercial Bank of Ceylon',
    maskedIban: '•••• •••• 5204',
    last4: '5204',
    verified: true,
    verifiedAt: '3 Aug 2026',
    isDefault: false,
  },
  {
    id: 'b3',
    bankName: 'Sampath Bank',
    maskedIban: '•••• •••• 8841',
    last4: '8841',
    verified: true,
    verifiedAt: '20 Sep 2026',
    isDefault: false,
  },
  {
    id: 'b4',
    bankName: 'Hatton National Bank',
    maskedIban: '•••• •••• 0263',
    last4: '0263',
    verified: false,
    isDefault: false,
  },
];

export const walletTransactions: Array<WalletTransaction> = [
  {
    title: 'Energy purchase',
    date: '07 Aug 2026 · 10:30 AM',
    amount: `- ${formatAed(25)}`,
    type: 'buy',
  },
  {
    title: 'Energy sold',
    date: '06 Aug 2026 · 04:15 PM',
    amount: `+ ${formatAed(42.5)}`,
    type: 'sell',
  },
];
