import { describe, expect, it } from 'vitest';

import { OTHER_BANK } from './banks';
import { bankNameOf, normalizeAccountNumber, withdrawSchema } from './schemas';

const valid = {
  amount: '500',
  accountHolderName: 'Hanan Ahmed',
  bank: 'Bank of Ceylon',
  otherBankName: '',
  accountNumber: '1234567890',
};

function errorsFor(values: Partial<typeof valid>) {
  const result = withdrawSchema(100_000).safeParse({ ...valid, ...values });
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
}

describe('withdrawSchema', () => {
  it('accepts a complete withdrawal', () => {
    expect(errorsFor({})).toEqual([]);
  });

  it.each([
    ['an apostrophe or hyphen', "D'Silva Perera-Fernando"],
    ['an initial', 'A. B. Perera'],
    ['Sinhala', 'හනාන් අහමඩ්'],
    ['Tamil', 'ஹனான் அஹமட்'],
  ])('accepts a holder name with %s', (_name, accountHolderName) => {
    expect(errorsFor({ accountHolderName })).toEqual([]);
  });

  it.each([
    ['empty', ''],
    ['one letter', 'H'],
    ['digits', 'Hanan 123'],
    ['symbols', 'Hanan <script>'],
    ['over 100 characters', 'a'.repeat(101)],
  ])('refuses a holder name that is %s', (_name, accountHolderName) => {
    expect(errorsFor({ accountHolderName })).toEqual(['accountHolderName']);
  });

  it.each([
    ['spaces', '1234 5678 90'],
    ['hyphens', '1234-5678-90'],
    ['the shortest length', '123456'],
    ['the longest length', '1'.repeat(18)],
  ])('accepts an account number with %s', (_name, accountNumber) => {
    expect(errorsFor({ accountNumber })).toEqual([]);
  });

  it.each([
    ['too short', '12345'],
    ['too long', '1'.repeat(19)],
    ['letters', 'AB12345678'],
    ['an IBAN', 'AE070331234567890123456'],
    ['symbols', '1234$5678'],
  ])('refuses an account number that is %s', (_name, accountNumber) => {
    expect(errorsFor({ accountNumber })).toEqual(['accountNumber']);
  });

  it('needs a bank', () => {
    expect(errorsFor({ bank: '' })).toEqual(['bank']);
  });

  it('needs a valid name when the bank is not listed', () => {
    expect(errorsFor({ bank: OTHER_BANK, otherBankName: '' })).toEqual([
      'otherBankName',
    ]);
    expect(errorsFor({ bank: OTHER_BANK, otherBankName: '<b>' })).toEqual([
      'otherBankName',
    ]);
    expect(
      errorsFor({ bank: OTHER_BANK, otherBankName: 'Lanka Bank (Pvt) Ltd.' }),
    ).toEqual([]);
  });

  it.each([
    ['the full name in another case', 'bank of ceylon', 'Bank of Ceylon'],
    ['a short name', 'BOC', 'Bank of Ceylon'],
    ['a short name with dots', 'H.N.B', 'Hatton National Bank'],
    ['the name with PLC', 'Sampath Bank PLC', 'Sampath Bank'],
    ['no apostrophe', 'Peoples Bank', "People's Bank"],
  ])(
    'asks to choose a listed bank typed as %s',
    (_name, otherBankName, listed) => {
      const result = withdrawSchema(100_000).safeParse({
        ...valid,
        bank: OTHER_BANK,
        otherBankName,
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe(
        `${listed} is in the list. Choose it there instead.`,
      );
    },
  );

  it('explains which characters a bank name can use', () => {
    const result = withdrawSchema(100_000).safeParse({
      ...valid,
      bank: OTHER_BANK,
      otherBankName: 'Lanka Bank!',
    });

    expect(result.error?.issues[0]?.message).toMatch(/letters, numbers/);
  });

  // The field is hidden once a listed bank is chosen, so its error couldn't be seen.
  it('ignores a typed bank name after switching back to a listed bank', () => {
    expect(errorsFor({ otherBankName: 'x'.repeat(500) })).toEqual([]);
  });
});

describe('bankNameOf', () => {
  it('uses the listed bank, or the typed name for "Other bank"', () => {
    expect(bankNameOf({ bank: 'Sampath Bank', otherBankName: 'ignored' })).toBe(
      'Sampath Bank',
    );
    expect(
      bankNameOf({ bank: OTHER_BANK, otherBankName: '  Lanka Bank ' }),
    ).toBe('Lanka Bank');
  });
});

describe('normalizeAccountNumber', () => {
  it('drops the spaces and hyphens people type between groups', () => {
    expect(normalizeAccountNumber(' 1234-5678 90 ')).toBe('1234567890');
  });
});
