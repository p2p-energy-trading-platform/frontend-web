import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '#/components/ui/button';
import { Card } from '#/components/ui/card';
import { EmptyState } from '#/components/ui/empty-state';
import { Input } from '#/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select';
import { Skeleton } from '#/components/ui/skeleton';
import { MARKET_LOCALE } from '#/data/currency';
import type { Transaction, TransactionType } from '#/features/wallet/api';
import { useTransactions } from '#/features/wallet/hooks';
import { formatCreditChange } from '#/features/wallet/money';

const ALL = 'all';

const TYPE_LABELS: Record<TransactionType, string> = {
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  trade: 'Trade',
  adjustment: 'Adjustment',
};

const FILTER_LABELS: Record<string, string> = {
  [ALL]: 'All Transactions',
  deposit: 'Deposits',
  withdrawal: 'Withdrawals',
  trade: 'Trades',
  adjustment: 'Adjustments',
};

const dateFormat = new Intl.DateTimeFormat(MARKET_LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function isTransactionType(value: string): value is TransactionType {
  return value in TYPE_LABELS;
}

function formatDate(iso: string): string {
  const parts = dateFormat.formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const period = get('dayPeriod');
  return `${get('day')} ${get('month')} ${get('year')} · ${get('hour')}:${get('minute')}${period ? ` ${period.toUpperCase()}` : ''}`;
}

export function TransactionHistory() {
  const [type, setType] = useState<TransactionType | undefined>();
  // The cursor of every page up to the current one, so Previous can go back.
  const [cursors, setCursors] = useState<Array<string | undefined>>([
    undefined,
  ]);
  const page = useTransactions(type, cursors[cursors.length - 1]);

  function filterBy(value: string | null) {
    setType(value !== null && isTransactionType(value) ? value : undefined);
    setCursors([undefined]);
  }

  const nextCursor = page.data?.nextCursor;
  // Only a history longer than one page gets the page controls.
  const paged = cursors.length > 1 || Boolean(nextCursor);

  return (
    <Card className="flex w-full flex-col gap-6 border-border-subtle bg-card p-6 lg:min-h-96 lg:w-3/5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-heading-4 text-text-secondary">
          Transaction History
        </h2>

        <Button
          variant="outline"
          className="border-primary cursor-pointer"
          size="lg"
        >
          <ArrowUpRight />
          Export CSV
        </Button>
      </div>

      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Search description or reference"
          aria-label="Search transactions"
          className="w-full"
        />

        <Select
          items={FILTER_LABELS}
          value={type ?? ALL}
          onValueChange={filterBy}
        >
          <SelectTrigger
            aria-label="Filter transactions"
            className="w-full sm:w-fit"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {Object.entries(FILTER_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {page.isPending ? (
        <div
          className="flex flex-col gap-3"
          aria-busy="true"
          aria-label="Loading transactions"
        >
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      ) : page.isError ? (
        <EmptyState
          icon={AlertTriangle}
          title="Couldn't load your transactions"
          description="Something went wrong while loading your wallet history."
          action={
            <Button variant="outline" onClick={() => void page.refetch()}>
              Retry
            </Button>
          }
        />
      ) : page.data.items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={
            type
              ? `No ${FILTER_LABELS[type].toLowerCase()} yet`
              : 'No transactions yet'
          }
          description="Deposits, withdrawals and trades will show here."
        />
      ) : (
        <>
          {page.data.items.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}

          {paged ? (
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={cursors.length === 1 || page.isPlaceholderData}
                onClick={() => setCursors((list) => list.slice(0, -1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!nextCursor || page.isPlaceholderData}
                onClick={() => {
                  if (nextCursor) setCursors((list) => [...list, nextCursor]);
                }}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const incoming = transaction.amount > 0;
  const pending = transaction.status === 'pending';

  return (
    <div className="flex items-center justify-between border-b border-border-subtle pb-3">
      <div className="flex items-center gap-3">
        {incoming ? (
          <ArrowUpRight className="size-5 text-text-secondary" />
        ) : (
          <ArrowDownLeft className="size-5 text-text-secondary" />
        )}

        <div>
          <p className="text-text-primary">{TYPE_LABELS[transaction.type]}</p>

          <p className="text-caption text-text-secondary">
            {formatDate(transaction.createdAt)}
            {pending ? ' · Pending' : ''}
          </p>
        </div>
      </div>

      <p
        className={
          incoming ? 'text-feedback-success-text' : 'text-text-primary'
        }
      >
        {formatCreditChange(transaction.amount)} credits
      </p>
    </div>
  );
}
