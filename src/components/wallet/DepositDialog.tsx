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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select';
import type { PaymentMethod } from '#/features/wallet/api';
import { isCardExpired } from '#/features/wallet/card-expiry';
import {
  rememberPendingDeposit,
  useCreateDeposit,
  usePaymentMethods,
} from '#/features/wallet/hooks';
import { useIdempotencyKey } from '#/features/wallet/idempotency';
import {
  formatCredits,
  MIN_DEPOSIT_UNITS,
  parseCredits,
} from '#/features/wallet/money';
import { depositSchema } from '#/features/wallet/schemas';
import type { DepositValues } from '#/features/wallet/schemas';
import { ApiError } from '#/lib/api-client';
import { formatFieldError } from '#/lib/form-errors';
import { CardLogo } from './CardLogo';

// The "Pay with" choice that opens Stripe Checkout instead of charging a saved card.
const NEW_CARD = 'new-card';

function cardLabel(card: PaymentMethod) {
  return (
    <span className="flex items-center gap-2">
      <CardLogo brand={card.brand} />
      •••• {card.last4}
    </span>
  );
}

export function DepositDialog({
  redirect = (url: string) => window.location.assign(url),
}: {
  // Swappable so tests don't navigate away.
  redirect?: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const idempotency = useIdempotencyKey();
  const createDeposit = useCreateDeposit();

  // Saved cards are charged in one click; the default card is chosen first.
  const cards = usePaymentMethods().data ?? [];
  const eligibleCards = cards.filter((card) => !isCardExpired(card));
  const [choice, setChoice] = useState<string | undefined>();
  const payWith =
    choice !== undefined &&
    (choice === NEW_CARD || eligibleCards.some((c) => c.id === choice))
      ? choice
      : ((eligibleCards.find((c) => c.isDefault) ?? eligibleCards.at(0))?.id ??
        NEW_CARD);
  const savedCard = payWith === NEW_CARD ? undefined : payWith;

  const form = useForm({
    defaultValues: { amount: '' } satisfies DepositValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: depositSchema },
    onSubmit: async ({ value }) => {
      const amount = parseCredits(value.amount);
      if (amount === undefined) return;

      if (savedCard !== undefined) {
        const selected = cards.find((card) => card.id === savedCard);
        if (!selected || isCardExpired(selected)) {
          const valid = cards.filter((card) => !isCardExpired(card));
          setChoice(
            (valid.find((card) => card.isDefault) ?? valid.at(0))?.id ??
              NEW_CARD,
          );
          return;
        }
      }
      const paymentMethodId = savedCard;

      let deposit;
      try {
        deposit = await createDeposit.mutateAsync({
          amount,
          idempotencyKey: idempotency.keyFor({
            amount,
            paymentMethodId,
          }),
          paymentMethodId,
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 400) {
          // A declined request replays the same result if retried with this key.
          idempotency.reset();
        }
        return;
      }

      rememberPendingDeposit(deposit.depositId);
      if (deposit.checkoutUrl) {
        // Stripe Checkout, or the bank's 3-D Secure page for a saved card.
        redirect(deposit.checkoutUrl);
      } else if (paymentMethodId !== undefined) {
        // Charged already: the wallet page shows "Checking your payment…" until Stripe confirms it.
        redirect('/wallet?deposit=success');
      }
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
          idempotency.reset();
          setChoice(undefined);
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
            {savedCard === undefined
              ? "You'll pay on Stripe's secure page and come back here when it's done. Stripe shows the exact amount and currency before you pay."
              : 'Your saved card is charged straight away. Your bank may ask you to confirm the payment.'}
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

            {cards.length > 0 ? (
              <Field>
                <FieldLabel id="deposit-pay-with-label">Pay with</FieldLabel>
                <Select
                  value={payWith}
                  onValueChange={(value) => {
                    createDeposit.reset();
                    setChoice(value ?? undefined);
                  }}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-labelledby="deposit-pay-with-label"
                  >
                    <SelectValue>
                      {(value: string) => {
                        const card = eligibleCards.find((c) => c.id === value);
                        return card ? cardLabel(card) : 'A new card on Stripe';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {eligibleCards.map((card) => (
                      <SelectItem key={card.id} value={card.id}>
                        {cardLabel(card)}
                      </SelectItem>
                    ))}
                    <SelectItem value={NEW_CARD}>
                      A new card on Stripe
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ) : null}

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
                  {savedCard === undefined
                    ? isSubmitting || createDeposit.isPending
                      ? 'Opening Stripe…'
                      : 'Continue to payment'
                    : isSubmitting || createDeposit.isPending
                      ? 'Paying…'
                      : 'Pay now'}
                </Button>
              )}
            </form.Subscribe>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
