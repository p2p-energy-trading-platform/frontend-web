import { revalidateLogic, useForm } from '@tanstack/react-form';
import { ArrowUpRight } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { Button } from '#/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '#/components/ui/field';
import { Input } from '#/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select';
import { toast } from '#/components/ui/toast';
import type { WithdrawalDestination } from '#/features/wallet/api';
import { BANKS, OTHER_BANK } from '#/features/wallet/banks';
import { useRequestWithdrawal } from '#/features/wallet/hooks';
import {
  formatCredits,
  MIN_WITHDRAWAL_UNITS,
  parseCredits,
} from '#/features/wallet/money';
import {
  bankNameOf,
  normalizeAccountNumber,
  withdrawSchema,
} from '#/features/wallet/schemas';
import type { WithdrawValues } from '#/features/wallet/schemas';
import { formatFieldError } from '#/lib/form-errors';

const BANK_LABELS: Record<string, string> = {
  ...Object.fromEntries(BANKS.map((bank) => [bank, bank])),
  [OTHER_BANK]: 'Other bank',
};

interface Review {
  amount: number;
  destination: WithdrawalDestination;
}

export function WithdrawDialog({ available }: { available: number }) {
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  // One key per withdrawal attempt. Billing doesn't dedupe withdrawals yet, so the confirm
  // button is also disabled while a request is in flight.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );
  const requestWithdrawal = useRequestWithdrawal();
  // isPending only updates on the next render, so a fast second click would still get through.
  const inFlight = useRef(false);
  const schema = useMemo(() => withdrawSchema(available), [available]);

  const form = useForm({
    defaultValues: {
      amount: '',
      accountHolderName: '',
      bank: '',
      otherBankName: '',
      accountNumber: '',
    } satisfies WithdrawValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => {
      const amount = parseCredits(value.amount);
      if (amount === undefined) return;
      setReview({
        amount,
        destination: {
          accountHolderName: value.accountHolderName.trim(),
          bankName: bankNameOf(value),
          accountNumber: normalizeAccountNumber(value.accountNumber),
        },
      });
    },
  });

  function textField(
    name: 'accountHolderName' | 'otherBankName' | 'accountNumber',
    label: string,
    autoComplete: string,
  ) {
    return (
      <form.Field name={name}>
        {(field) => (
          <Field data-invalid={field.state.meta.errors.length > 0}>
            <FieldLabel htmlFor={`withdraw-${name}`}>{label}</FieldLabel>
            <Input
              id={`withdraw-${name}`}
              autoComplete={autoComplete}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              aria-invalid={field.state.meta.errors.length > 0}
            />
            <FieldError
              errors={field.state.meta.errors.map(formatFieldError)}
            />
          </Field>
        )}
      </form.Field>
    );
  }

  function close() {
    setOpen(false);
    setReview(null);
    form.reset();
    requestWithdrawal.reset();
    setIdempotencyKey(crypto.randomUUID());
  }

  async function confirm() {
    if (review === null || inFlight.current) return;
    inFlight.current = true;
    try {
      await requestWithdrawal.mutateAsync({ ...review, idempotencyKey });
    } catch {
      return;
    } finally {
      inFlight.current = false;
    }
    close();
    toast.add({
      type: 'success',
      title: 'Withdrawal requested.',
      description: 'The amount is held until the payout is processed.',
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? setOpen(true) : close())}
    >
      <DialogTrigger
        render={<Button variant="outline" size="lg" className="px-4" />}
        disabled={available < MIN_WITHDRAWAL_UNITS}
      >
        <ArrowUpRight />
        Withdraw
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {review ? 'Confirm withdrawal' : 'Withdraw credits'}
          </DialogTitle>
          <DialogDescription>
            The amount is reserved straight away and paid to your bank account
            after review. You can cancel while it's pending.
          </DialogDescription>
        </DialogHeader>

        {review ? (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-text-secondary">Amount</dt>
              <dd className="font-semibold">{formatCredits(review.amount)}</dd>
              <dt className="text-text-secondary">Account holder</dt>
              <dd>{review.destination.accountHolderName}</dd>
              <dt className="text-text-secondary">Bank</dt>
              <dd>{review.destination.bankName}</dd>
              <dt className="text-text-secondary">Account</dt>
              <dd>{review.destination.accountNumber}</dd>
            </dl>

            {requestWithdrawal.error ? (
              <FieldError>{requestWithdrawal.error.message}</FieldError>
            ) : null}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setReview(null)}
                disabled={requestWithdrawal.isPending}
              >
                Back
              </Button>
              <Button
                onClick={() => void confirm()}
                disabled={requestWithdrawal.isPending}
              >
                {requestWithdrawal.isPending
                  ? 'Requesting…'
                  : 'Confirm withdrawal'}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <FieldGroup>
              <form.Field name="amount">
                {(field) => (
                  <Field data-invalid={field.state.meta.errors.length > 0}>
                    <FieldLabel htmlFor="withdraw-amount">
                      Amount (credits)
                    </FieldLabel>
                    <Input
                      id="withdraw-amount"
                      inputMode="decimal"
                      autoComplete="off"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                      aria-invalid={field.state.meta.errors.length > 0}
                    />
                    <p className="text-caption text-text-secondary">
                      {formatCredits(available)} available
                    </p>
                    <FieldError
                      errors={field.state.meta.errors.map(formatFieldError)}
                    />
                  </Field>
                )}
              </form.Field>

              {textField('accountHolderName', 'Account holder name', 'name')}

              <form.Field name="bank">
                {(field) => (
                  <Field data-invalid={field.state.meta.errors.length > 0}>
                    <FieldLabel id="withdraw-bank-label">Bank</FieldLabel>
                    <Select
                      items={BANK_LABELS}
                      value={field.state.value || null}
                      onValueChange={(value) => {
                        field.handleChange(value ?? '');
                      }}
                      onOpenChange={(isOpen) => {
                        if (!isOpen) field.handleBlur();
                      }}
                    >
                      <SelectTrigger
                        className="w-full"
                        aria-labelledby="withdraw-bank-label"
                        aria-invalid={field.state.meta.errors.length > 0}
                      >
                        <SelectValue placeholder="Choose your bank" />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        {BANKS.map((bank) => (
                          <SelectItem key={bank} value={bank}>
                            {bank}
                          </SelectItem>
                        ))}
                        <SelectItem value={OTHER_BANK}>Other bank</SelectItem>
                      </SelectContent>
                    </Select>
                    <FieldError
                      errors={field.state.meta.errors.map(formatFieldError)}
                    />
                  </Field>
                )}
              </form.Field>

              <form.Subscribe selector={(state) => state.values.bank}>
                {(bank) =>
                  bank === OTHER_BANK
                    ? textField('otherBankName', 'Bank name', 'off')
                    : null
                }
              </form.Subscribe>

              {textField('accountNumber', 'Account number', 'off')}

              <Button type="submit" size="lg">
                Review withdrawal
              </Button>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
