import { revalidateLogic, useForm } from '@tanstack/react-form';
import { ArrowDownLeft } from 'lucide-react';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '#/components/ui/field';
import { Input } from '#/components/ui/input';
import {
  rememberPendingDeposit,
  useCreateDeposit,
} from '#/features/wallet/hooks';
import {
  formatCredits,
  MIN_DEPOSIT_UNITS,
  parseCredits,
} from '#/features/wallet/money';
import { depositSchema } from '#/features/wallet/schemas';
import type { DepositValues } from '#/features/wallet/schemas';
import { formatFieldError } from '#/lib/form-errors';

function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

export function DepositDialog({
  redirect = (url: string) => window.location.assign(url),
}: {
  // Swappable so tests don't navigate away.
  redirect?: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // One key per deposit attempt, so a retry after a network error reuses the same deposit.
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const createDeposit = useCreateDeposit();

  const form = useForm({
    defaultValues: { amount: '' } satisfies DepositValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: depositSchema },
    onSubmit: async ({ value }) => {
      const amount = parseCredits(value.amount);
      if (amount === undefined) return;

      let deposit;
      try {
        deposit = await createDeposit.mutateAsync({ amount, idempotencyKey });
      } catch {
        return;
      }
      if (!deposit.checkoutUrl) return;

      rememberPendingDeposit(deposit.depositId);
      redirect(deposit.checkoutUrl);
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          form.reset();
          createDeposit.reset();
          setIdempotencyKey(newIdempotencyKey());
        }
      }}
    >
      <DialogTrigger render={<Button size="lg" className="px-4" />}>
        <ArrowDownLeft />
        Deposit
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add credits</DialogTitle>
          <DialogDescription>
            You'll pay on Stripe's secure page and come back here when it's
            done. Stripe shows the exact amount and currency before you pay.
          </DialogDescription>
        </DialogHeader>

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
                  <FieldLabel htmlFor="deposit-amount">
                    Amount (credits)
                  </FieldLabel>
                  <Input
                    id="deposit-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="1000"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      createDeposit.reset();
                      field.handleChange(event.target.value);
                    }}
                    aria-invalid={field.state.meta.errors.length > 0}
                  />
                  <FieldDescription>
                    Minimum {formatCredits(MIN_DEPOSIT_UNITS)}.
                  </FieldDescription>
                  <FieldError
                    errors={field.state.meta.errors.map(formatFieldError)}
                  />
                </Field>
              )}
            </form.Field>

            {createDeposit.error ? (
              <FieldError>{createDeposit.error.message}</FieldError>
            ) : null}

            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => (
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting || createDeposit.isPending}
                >
                  {isSubmitting || createDeposit.isPending
                    ? 'Opening Stripe…'
                    : 'Continue to payment'}
                </Button>
              )}
            </form.Subscribe>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
