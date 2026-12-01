import { Plus } from 'lucide-react';

import { CardList } from './CardList';
import { useWallet } from '#/hooks/useWallet';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';

export function PaymentMethods() {
  const wallet = useWallet();

  return (
    <Card className="w-full lg:min-w-0 lg:flex-1">
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-foreground">Payment methods</h3>

          <Button variant="outline">
            <Plus className="size-4" />
            Add
          </Button>
        </div>

        <CardList cards={wallet.cards} />
      </CardContent>
    </Card>
  );
}
