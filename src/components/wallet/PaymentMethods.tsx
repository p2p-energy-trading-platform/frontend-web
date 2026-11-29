import { useState } from 'react';
import { Plus } from 'lucide-react';

import { CardList } from './CardList';
import { BankAccountList } from './BankAccountList';
import { PaymentMethodTabs } from './PaymentMethodTabs';
import { useWallet } from '#/hooks/useWallet';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';

/** How many cards, and separately bank accounts, one account can save. */
export const MAX_PAYMENT_METHODS = 6;

export function PaymentMethods() {
  const wallet = useWallet();
  const [tab, setTab] = useState<'cards' | 'banks'>('cards');
  const saved = tab === 'cards' ? wallet.cards.length : wallet.accounts.length;
  const full = saved >= MAX_PAYMENT_METHODS;

  return (
    <Card className="w-full xl:w-[calc((100%-1.75rem)*0.35)] xl:min-w-0 xl:shrink-0">
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-foreground">Payment methods</h3>

          <Button variant="outline" disabled={full}>
            <Plus className="size-4" />
            Add
          </Button>
        </div>

        {full ? (
          <p className="mb-3 text-caption text-text-secondary">
            Maximum {MAX_PAYMENT_METHODS}{' '}
            {tab === 'cards' ? 'cards' : 'bank accounts'}. Remove one to add
            another.
          </p>
        ) : null}

        <PaymentMethodTabs tab={tab} setTab={setTab} />

        {tab === 'cards' ? (
          <CardList cards={wallet.cards} />
        ) : (
          <BankAccountList
            accounts={wallet.accounts}
            verificationNote={wallet.balance.verificationNote}
          />
        )}
      </CardContent>
    </Card>
  );
}
