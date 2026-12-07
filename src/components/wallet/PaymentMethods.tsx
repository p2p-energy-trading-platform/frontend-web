import { AlertTriangle, CreditCard, Plus } from 'lucide-react';
import { useState } from 'react';

import { EmptyState } from '#/components/ui/empty-state';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog';
import { Skeleton } from '#/components/ui/skeleton';
import { toast } from '#/components/ui/toast';
import type { PaymentMethod } from '#/features/wallet/api';
import {
  useCreateCardSetupSession,
  usePaymentMethods,
  useRemovePaymentMethod,
  useSetDefaultPaymentMethod,
} from '#/features/wallet/hooks';
import { CardList } from './CardList';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';

export function PaymentMethods({
  redirect = (url: string) => window.location.assign(url),
}: {
  // Swappable so tests don't navigate away.
  redirect?: (url: string) => void;
}) {
  const cards = usePaymentMethods();
  const setup = useCreateCardSetupSession();
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useRemovePaymentMethod();
  const [removing, setRemoving] = useState<PaymentMethod | undefined>();

  const addCard = () =>
    setup.mutate(undefined, {
      // Stripe collects the card and sends the user back to /wallet?card=added.
      onSuccess: ({ checkoutUrl }) => redirect(checkoutUrl),
      onError: (error) =>
        toast.add({
          type: 'error',
          title: "Couldn't open Stripe to add a card",
          description: error.message,
        }),
    });

  const makeDefault = (card: PaymentMethod) =>
    setDefault.mutate(card.id, {
      onSuccess: () =>
        toast.add({
          type: 'success',
          title: `Card ending ${card.last4} is now your default`,
        }),
      onError: (error) =>
        toast.add({
          type: 'error',
          title: "Couldn't change your default card",
          description: error.message,
        }),
    });

  const confirmRemove = (card: PaymentMethod) =>
    remove.mutate(card.id, {
      onSuccess: () => {
        setRemoving(undefined);
        toast.add({
          type: 'success',
          title: `Card ending ${card.last4} removed`,
        });
      },
      onError: (error) => {
        setRemoving(undefined);
        toast.add({
          type: 'error',
          title: "Couldn't remove the card",
          description: error.message,
        });
      },
    });

  return (
    <Card className="w-full lg:min-w-0 lg:flex-1">
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-foreground">Payment methods</h3>

          <Button
            variant="outline"
            disabled={setup.isPending}
            onClick={addCard}
          >
            <Plus className="size-4" />
            Add
          </Button>
        </div>

        {cards.isPending ? (
          <div
            className="space-y-2"
            aria-busy="true"
            aria-label="Loading payment methods"
          >
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-15 w-full rounded-xl" />
            ))}
          </div>
        ) : cards.isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load your cards"
            description="Something went wrong while loading your payment methods."
            action={
              <Button variant="outline" onClick={() => void cards.refetch()}>
                Retry
              </Button>
            }
          />
        ) : cards.data.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No saved cards"
            description="Add a card to deposit in one click. Your first deposit also saves its card. Card details stay with Stripe."
          />
        ) : (
          <CardList
            cards={cards.data}
            onSetDefault={makeDefault}
            onRemove={setRemoving}
          />
        )}
      </CardContent>

      <Dialog
        open={removing !== undefined}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoving(undefined);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove card ending {removing?.last4}?</DialogTitle>
            <DialogDescription>
              You won't be able to deposit with it. You can add it again later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={remove.isPending} />}
            >
              Keep card
            </DialogClose>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (removing) confirmRemove(removing);
              }}
            >
              {remove.isPending ? 'Removing…' : 'Remove card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
