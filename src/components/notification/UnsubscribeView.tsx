import { Link } from '@tanstack/react-router';
import { MailCheckIcon, MailWarningIcon, MailXIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { categoryFromToken, categoryLabel } from '#/features/notifications/api';
import { useUnsubscribe } from '#/features/notifications/hooks';
import { Button } from '#/components/ui/button';
import { FieldError } from '#/components/ui/field';
import { ApiError } from '#/lib/api-client';
import { getGeneralFormError, getRequestIdError } from '#/lib/form-errors';

const MISSING_TOKEN_ERROR = 'This link is missing its token.';

const ERROR_MESSAGES: Record<string, string> = {
  UNSUBSCRIBE_LINK_INVALID:
    'This link is not valid. Use the link from your latest email.',
  UNSUBSCRIBE_LINK_EXPIRED:
    'This link has expired. Links work for 60 days, so use the link from a newer email.',
  UNSUBSCRIBE_NOT_ALLOWED: "Security emails can't be turned off.",
};

function errorMessage(error: unknown): string | undefined {
  if (error instanceof ApiError && ERROR_MESSAGES[error.code]) {
    return ERROR_MESSAGES[error.code];
  }
  return getGeneralFormError(error); // 429 and network errors show as a toast
}

function StatusIcon({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <div
      className={`mx-auto flex size-14 items-center justify-center rounded-full ${tone} [&>svg]:size-7`}
    >
      {children}
    </div>
  );
}

export default function UnsubscribeView() {
  const mutation = useUnsubscribe();
  const token = new URLSearchParams(window.location.search).get('token');
  const category = token ? categoryFromToken(token) : undefined; // 'trading', or undefined for a bad token
  const error = token ? errorMessage(mutation.error) : MISSING_TOKEN_ERROR;
  const requestId = getRequestIdError(mutation.error);
  const linkIsDead =
    mutation.error instanceof ApiError && mutation.error.code in ERROR_MESSAGES; // invalid, expired or security: retrying never works

  function confirm() {
    if (!token) return;
    mutation.mutate({ token });
  }

  return (
    <section className="flex min-h-[70vh] items-center justify-center px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-bg-canvas p-6 text-center shadow-sm sm:p-8">
        {mutation.isSuccess ? (
          <>
            <StatusIcon tone="bg-feedback-success-background text-feedback-success-icon">
              <MailCheckIcon aria-hidden="true" />
            </StatusIcon>
            <h1 className="mt-5 font-heading text-heading-2">
              You&apos;re unsubscribed
            </h1>
            <p className="mt-3 text-sm text-text-tertiary">
              You won&apos;t get {categoryLabel(mutation.data.category)} emails
              anymore. You&apos;ll still see them in the GridX app.
            </p>
            <Button
              className="mt-6 w-full"
              render={<Link to="/" />}
              nativeButton={false}
            >
              Go to GridX
            </Button>
          </>
        ) : (
          <>
            {error ? (
              <StatusIcon tone="bg-feedback-error-background text-feedback-error-icon">
                <MailWarningIcon aria-hidden="true" />
              </StatusIcon>
            ) : (
              <StatusIcon tone="bg-brand-primary-muted text-accent">
                <MailXIcon aria-hidden="true" />
              </StatusIcon>
            )}
            <h1 className="mt-5 font-heading text-heading-2">
              {category
                ? `Unsubscribe from ${categoryLabel(category)} emails?`
                : 'Unsubscribe from emails?'}
            </h1>
            <p className="mt-3 text-sm text-text-tertiary">
              We&apos;ll stop sending these emails. Notifications in the GridX
              app stay on, and security emails are always sent.
            </p>

            {error ? (
              <FieldError className="mt-5 justify-center">{error}</FieldError>
            ) : null}
            {requestId ? (
              <p className="mt-2 text-xs text-text-disabled">{requestId}</p>
            ) : null}

            <Button
              type="button"
              className="mt-6 w-full"
              disabled={!token || linkIsDead || mutation.isPending}
              onClick={confirm}
            >
              {mutation.isPending ? 'Unsubscribing...' : 'Unsubscribe'}
            </Button>
            <p className="mt-4 text-sm text-text-tertiary">
              Changed your mind?{' '}
              <Link
                to="/"
                className="font-semibold text-accent hover:underline"
              >
                Go to GridX
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
