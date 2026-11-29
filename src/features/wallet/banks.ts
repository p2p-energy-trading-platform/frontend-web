/**
 * Banks a withdrawal can be paid to. Withdrawals are paid in Sri Lanka (billing charges LKR),
 * so these are the main licensed banks there. The name is what billing stores, so renaming
 * one only affects new withdrawals.
 */
export const BANKS = [
  'Amana Bank',
  'Bank of Ceylon',
  'Cargills Bank',
  'Commercial Bank of Ceylon',
  'DFCC Bank',
  'Hatton National Bank',
  'HDFC Bank',
  'HSBC',
  'National Development Bank',
  'National Savings Bank',
  'Nations Trust Bank',
  'Pan Asia Bank',
  "People's Bank",
  'Regional Development Bank',
  'Sampath Bank',
  'Sanasa Development Bank',
  'Seylan Bank',
  'Standard Chartered',
  'Union Bank of Colombo',
] as const;

/** Picked when the user's bank isn't listed; they then type its name. */
export const OTHER_BANK = 'other';

export type Bank = (typeof BANKS)[number];

// Short names people commonly type for listed banks.
const BANK_ALIASES: Record<string, Bank> = {
  boc: 'Bank of Ceylon',
  combank: 'Commercial Bank of Ceylon',
  commercialbank: 'Commercial Bank of Ceylon',
  dfcc: 'DFCC Bank',
  hnb: 'Hatton National Bank',
  ndb: 'National Development Bank',
  nsb: 'National Savings Bank',
  ntb: 'Nations Trust Bank',
  pabc: 'Pan Asia Bank',
  peoples: "People's Bank",
  rdb: 'Regional Development Bank',
  sampath: 'Sampath Bank',
  seylan: 'Seylan Bank',
  unionbank: 'Union Bank of Colombo',
};

// Compares names ignoring case, spaces and punctuation, and common suffixes like "PLC".
function key(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(plc|ltd|limited)\b/g, '')
    .replace(/[^\p{L}\p{M}\d]/gu, '');
}

const LISTED = new Map<string, Bank>([
  ...BANKS.map((bank) => [key(bank), bank] as const),
  ...Object.entries(BANK_ALIASES),
]);

/** The listed bank a typed name refers to, so the user can be asked to pick it instead. */
export function findListedBank(name: string): Bank | undefined {
  return LISTED.get(key(name));
}
