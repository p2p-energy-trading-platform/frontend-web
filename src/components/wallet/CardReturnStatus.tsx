import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { toast } from '#/components/ui/toast';
import { paymentMethodsQueryOptions } from '#/features/wallet/hooks';

export type CardResult = 'added' | 'cancelled';

/*
 * Reports the return from Stripe's page for adding a card: a quiet "Checking your card…" toast
 * while the card list reloads, then the outcome in its place.
 */
export function CardReturnStatus({
  result,
  onSettled,
}: {
  result: CardResult | undefined;
  /** Called once the outcome is shown, to clear the return marker from the URL. */
  onSettled: () => void;
}) {
  const queryClient = useQueryClient();
  const reported = useRef<CardResult | undefined>(undefined);

  useEffect(() => {
    if (result === undefined || reported.current === result) return;
    reported.current = result;

    if (result === 'cancelled') {
      toast.add({
        type: 'info',
        title: 'No card was added',
        timeout: 5000,
      });
      onSettled();
      return;
    }

    const checking = toast.add({
      type: 'loading',
      title: 'Checking your card…',
      priority: 'low',
      timeout: 0,
    });
    // Stripe has saved the card by the time it sends the user back.
    void queryClient
      .fetchQuery({ ...paymentMethodsQueryOptions, staleTime: 0 })
      .then(
        () =>
          toast.update(checking, {
            type: 'success',
            title: 'Card saved',
            description: 'You can now deposit with it in one click.',
            timeout: 5000,
          }),
        () =>
          toast.update(checking, {
            type: 'warning',
            title: "We couldn't load your cards",
            description: 'If you added a card, it shows once the page reloads.',
            timeout: 5000,
          }),
      )
      .finally(onSettled);
  }, [result, onSettled, queryClient]);

  return null;
}
