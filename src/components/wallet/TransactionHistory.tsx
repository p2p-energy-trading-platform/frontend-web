import { AlertTriangle, ArrowUpRight, ReceiptText } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '#/components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table';
import { MARKET_LOCALE } from '#/data/currency';
import type { Transaction, TransactionType } from '#/features/wallet/api';
import { useTransactions } from '#/features/wallet/hooks';
import {
  formatCreditAmount,
  formatCreditChange,
} from '#/features/wallet/money';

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

const dayFormat = new Intl.DateTimeFormat(MARKET_LOCALE, {
  dateStyle: 'medium',
});
const timeFormat = new Intl.DateTimeFormat(MARKET_LOCALE, {
  timeStyle: 'short',
});

function isTransactionType(value: string): value is TransactionType {
  return value in TYPE_LABELS;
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
          <Table aria-busy={page.isPlaceholderData}>
            <TableHeader>
              <TableRow className="h-14">
                <TableHead className="text-center">Date</TableHead>
                <TableHead className="text-center">Type</TableHead>
                <TableHead className="text-center whitespace-normal">
                  Amount (credits)
                </TableHead>
                {/* Narrow screens drop the least needed columns instead of scrolling. */}
                <TableHead className="hidden text-center whitespace-normal md:table-cell">
                  Balance (credits)
                </TableHead>
                <TableHead className="hidden text-center 2xl:table-cell">
                  Reference
                </TableHead>
                <TableHead className="text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.data.items.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                />
              ))}
            </TableBody>
          </Table>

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
  const pending = transaction.status === 'pending';

  // A pending amount hasn't moved the balance yet, so it is muted rather than coloured.
  const amountColor = pending
    ? 'text-text-tertiary'
    : transaction.amount > 0
      ? 'text-feedback-success-text'
      : 'text-text-primary';

  return (
    <TableRow className="h-14">
      <TableCell className="whitespace-nowrap">
        <div>{dayFormat.format(new Date(transaction.createdAt))}</div>
        <div className="text-caption text-text-tertiary">
          {timeFormat.format(new Date(transaction.createdAt))}
        </div>
      </TableCell>
      <TableCell className="text-center">
        {TYPE_LABELS[transaction.type]}
      </TableCell>
      <TableCell
        className={`text-center whitespace-nowrap tabular-nums ${amountColor}`}
      >
        {formatCreditChange(transaction.amount)}
      </TableCell>
      <TableCell className="hidden text-center whitespace-nowrap tabular-nums text-text-secondary md:table-cell">
        {transaction.balanceAfter === null
          ? '—'
          : formatCreditAmount(transaction.balanceAfter)}
      </TableCell>
      <TableCell className="hidden text-center 2xl:table-cell">
        <span className="font-mono text-caption" title={transaction.reference}>
          {transaction.reference.slice(0, 8)}
        </span>
      </TableCell>
      <TableCell className="text-center">
        {pending ? (
          <Badge className="border-feedback-warning-border bg-feedback-warning-background text-feedback-warning-text">
            Pending
          </Badge>
        ) : (
          <span className="text-caption text-text-tertiary">Completed</span>
        )}
      </TableCell>
    </TableRow>
  );
}
