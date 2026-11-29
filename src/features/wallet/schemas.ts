import { z } from 'zod';

import { findListedBank, OTHER_BANK } from './banks';
import {
  formatCredits,
  MAX_DEPOSIT_UNITS,
  MIN_DEPOSIT_UNITS,
  MIN_WITHDRAWAL_UNITS,
  parseCredits,
} from './money';

function creditsField(min: number, max: number, maxMessage: string) {
  return z
    .string()
    .refine(
      (value) => parseCredits(value) !== undefined,
      'Enter an amount like 100 or 100.50',
    )
    .refine(
      (value) => (parseCredits(value) ?? 0) >= min,
      `The minimum is ${formatCredits(min)}`,
    )
    .refine((value) => (parseCredits(value) ?? 0) <= max, maxMessage);
}

export const depositSchema = z.object({
  amount: creditsField(
    MIN_DEPOSIT_UNITS,
    MAX_DEPOSIT_UNITS,
    `The maximum is ${formatCredits(MAX_DEPOSIT_UNITS)}`,
  ),
});

export type DepositValues = z.infer<typeof depositSchema>;

/*
 * Withdrawal destination rules. The gateway enforces the same ones, so keep them in step with
 * api-gateway/src/features/wallet/schemas.ts.
 *
 * Sri Lankan account numbers are digits only, and their length depends on the bank (about 7 to
 * 16). Banks don't publish exact formats, so this checks the shape rather than a length per bank,
 * which could refuse real accounts.
 */
// \p{M} covers the vowel signs Sinhala and Tamil names are written with.
const HOLDER_NAME = /^\p{L}[\p{L}\p{M} .'-]{1,99}$/u;
const BANK_NAME = /^[\p{L}\d][\p{L}\p{M}\d &.'()-]{1,99}$/u;
const ACCOUNT_NUMBER = /^\d{6,18}$/;

/** Users often type account numbers in groups, like 1234-5678 90. */
export function normalizeAccountNumber(input: string): string {
  return input.replace(/[\s-]/g, '');
}

export function withdrawSchema(available: number) {
  return z
    .object({
      amount: creditsField(
        MIN_WITHDRAWAL_UNITS,
        available,
        `You have ${formatCredits(available)} available`,
      ),
      accountHolderName: z
        .string()
        .trim()
        .regex(HOLDER_NAME, 'Enter the name on the account, as letters only'),
      bank: z.string().min(1, 'Choose your bank'),
      otherBankName: z.string(),
      accountNumber: z
        .string()
        .refine(
          (value) => ACCOUNT_NUMBER.test(normalizeAccountNumber(value)),
          'Enter your account number: 6 to 18 digits',
        ),
    })
    .superRefine((values, ctx) => {
      // Only checked while "Other bank" is chosen: the field is hidden otherwise.
      if (values.bank !== OTHER_BANK) return;
      const message = otherBankNameProblem(values.otherBankName.trim());
      if (message) {
        ctx.addIssue({ code: 'custom', path: ['otherBankName'], message });
      }
    });
}

function otherBankNameProblem(name: string): string | undefined {
  if (name === '') return 'Enter the bank name';
  // Otherwise the same bank would be stored under different spellings.
  const listed = findListedBank(name);
  if (listed) return `${listed} is in the list. Choose it there instead.`;
  if (!BANK_NAME.test(name)) {
    return name.length > 100
      ? 'Use 100 characters or fewer'
      : "Use letters, numbers, spaces and & . ' ( ) - only";
  }
  return undefined;
}

export type WithdrawValues = z.input<ReturnType<typeof withdrawSchema>>;

/** The bank name billing stores: the listed bank, or the one the user typed. */
export function bankNameOf(
  values: Pick<WithdrawValues, 'bank' | 'otherBankName'>,
) {
  return values.bank === OTHER_BANK ? values.otherBankName.trim() : values.bank;
}
