import { ReceiptText } from 'lucide-react';
import { useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert';
import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import { Card } from '#/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog';
import { EmptyState } from '#/components/ui/empty-state';
import {
  Select,
  SelectContent,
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
import {
  TRANSACTIONS_PAGE_SIZE,
  useCancelWithdrawal,
  useTransactions,
} from '#/features/wallet/hooks';
import {
  formatCreditAmount,
  formatCreditChange,
  formatCredits,
} from '#/features/wallet/money';

const ALL = 'all';

const TYPE_LABELS: Record<TransactionType, string> = {
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  trade: 'Trade',
  adjustment: 'Adjustment',
};

const FILTER_LABELS: Record<string, string> = {
  [ALL]: 'All types',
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
  const cursor = cursors[cursors.length - 1];
  const page = useTransactions(type, cursor);
  const cancel = useCancelWithdrawal();
  // The withdrawal the user is asked to confirm cancelling.
  const [confirming, setConfirming] = useState<Transaction | null>(null);

  function closeConfirm() {
    setConfirming(null);
    cancel.reset();
  }

  function confirmCancel() {
    if (!confirming) return;
    cancel.mutate(confirming.reference, { onSuccess: closeConfirm });
  }

  function filterBy(value: string | null) {
    setType(value !== null && isTransactionType(value) ? value : undefined);
    setCursors([undefined]);
  }

  const nextCursor = page.data?.nextCursor;
  const loadingPage = page.isPlaceholderData;
  // Only a history longer than one page gets the page controls.
  const paged = cursors.length > 1 || Boolean(nextCursor);

  return (
    <Card className="flex w-full flex-col gap-6 border-border-subtle bg-card p-6 xl:px-5 xl:w-[calc((100%-1.75rem)*0.65)] xl:min-w-0 xl:shrink-0">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-heading-4 text-text-secondary">
          Transaction history
        </h2>

        <Select
          items={FILTER_LABELS}
          value={type ?? ALL}
          onValueChange={filterBy}
        >
          <SelectTrigger
            aria-label="Filter by type"
            className="w-full sm:w-fit"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(FILTER_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {page.isPending ? (
        <div
          className="flex flex-col gap-3"
          aria-busy="true"
          aria-label="Loading transactions"
        >
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      ) : page.isError ? (
        <Alert variant="destructive">
          <AlertTitle>Couldn't load your transactions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            {page.error.message}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void page.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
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
          {/* While paging, keep room for a full page (header + rows of h-14) so Previous and
              Next stay put. A history that fits on one page takes only the room it needs. */}
          <div
            style={
              paged
                ? { minHeight: `${(TRANSACTIONS_PAGE_SIZE + 1) * 3.5}rem` }
                : undefined
            }
          >
            <Table aria-busy={loadingPage}>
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
                  <TableHead className="text-center">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {page.data.items.map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    onCancel={() => setConfirming(transaction)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          {paged ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-caption text-text-secondary">
                Page {cursors.length}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cursors.length === 1 || loadingPage}
                  onClick={() => setCursors((list) => list.slice(0, -1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!nextCursor || loadingPage}
                  onClick={() => {
                    if (nextCursor) setCursors((list) => [...list, nextCursor]);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !cancel.isPending) closeConfirm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel this withdrawal?</DialogTitle>
            <DialogDescription>
              {confirming
                ? `The ${formatCredits(Math.abs(confirming.amount))} held for it go back to your available balance.`
                : null}
            </DialogDescription>
          </DialogHeader>

          {cancel.error ? (
            <p role="alert" className="text-caption text-destructive">
              Couldn't cancel the withdrawal: {cancel.error.message}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              disabled={cancel.isPending}
              onClick={closeConfirm}
            >
              Keep withdrawal
            </Button>
            <Button
              variant="destructive"
              disabled={cancel.isPending}
              onClick={confirmCancel}
            >
              {cancel.isPending ? 'Cancelling…' : 'Cancel withdrawal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function TransactionRow({
  transaction,
  onCancel,
}: {
  transaction: Transaction;
  onCancel: () => void;
}) {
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
      <TableCell className="text-center">
        {pending && transaction.type === 'withdrawal' ? (
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
