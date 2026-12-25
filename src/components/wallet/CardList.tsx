import {
  Check,
  CreditCard,
  EllipsisVertical,
  Star,
  Trash2,
} from 'lucide-react';

import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu';
import type { PaymentMethod } from '#/features/wallet/api';
import { isCardExpired } from '#/features/wallet/card-expiry';
import { CardLogo } from './CardLogo';

interface CardListProps {
  cards: Array<PaymentMethod>;
  onSetDefault: (card: PaymentMethod) => void;
  onRemove: (card: PaymentMethod) => void;
}

export function formatExpiry(card: PaymentMethod): string {
  const month = String(card.expMonth).padStart(2, '0');
  const year = String(card.expYear % 100).padStart(2, '0');
  return `${month}/${year}`;
}

export function CardList({ cards, onSetDefault, onRemove }: CardListProps) {
  return (
    <div className="space-y-2 w-full">
      {cards.map((card) => {
        const expired = isCardExpired(card);
        return (
          <div
            key={card.id}
            className="flex items-center gap-3 px-3.5 py-3 rounded-xl bg-secondary border border-border-default"
          >
            <CreditCard size={17} className="text-muted-foreground" />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardLogo brand={card.brand} />

                <span className="text-label-lg text-foreground">
                  •••• {card.last4}
                </span>

                {card.isDefault && (
                  <span className="text-caption text-text-tertiary px-2 rounded-xl border border-border-default">
                    Default
                  </span>
                )}

                {expired && <Badge variant="destructive">Expired</Badge>}

                {!expired && (
                  <>
                    {/* Stripe checked the card when it was saved. */}
                    <Check size={11} className="text-accent" />
                  </>
                )}
              </div>

              <p className="text-caption text-text-tertiary mt-0.5">
                Expires {formatExpiry(card)} · Deposit only
              </p>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Options for card ending ${card.last4}`}
                  />
                }
              >
                <EllipsisVertical />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto">
                {!card.isDefault && !expired && (
                  <DropdownMenuItem onClick={() => onSetDefault(card)}>
                    <Star />
                    Set as default
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onRemove(card)}
                >
                  <Trash2 />
                  Remove card
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      })}
    </div>
  );
}
