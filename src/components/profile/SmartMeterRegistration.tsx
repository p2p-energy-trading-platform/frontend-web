import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Loader, RadioTower, RefreshCw } from 'lucide-react';

import { MeterRequestError } from '#/components/auth/MeterRequestError';
import { SmartMeterStep } from '#/components/auth/SmartMeterStep';
import { Alert, AlertDescription } from '#/components/ui/alert';
import { Badge } from '#/components/ui/badge';
import { Button } from '#/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card';
import { useAuthUser } from '#/features/auth/hooks';
import { useSelectedHouse } from '#/features/iot/hooks';
import {
  myRegistrationOptions,
  useReverifyRegistration,
} from '#/features/registration/hooks';
import {
  readMeterRegistration,
  saveMeterRegistration,
} from '#/features/registration/storage';
import type { MeterRegistrationRecord } from '#/features/registration/storage';

function registrationLabel(status: string) {
  switch (status.trim().toUpperCase()) {
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    case 'EXPIRED':
      return 'Timed out';
    default:
      return 'Awaiting DEWA approval';
  }
}

export default function SmartMeterRegistration() {
  const { data: user } = useAuthUser();
  const selected = useSelectedHouse();
  const reverifyMutation = useReverifyRegistration();
  const client = useQueryClient();
  const userId = user?.userId;
  const options = myRegistrationOptions(userId);
  const shouldLoad = Boolean(userId) && !selected.house && !selected.isLoading;
  const query = useQuery({
    ...options,
    enabled: shouldLoad,
  });
  const [storageError, setStorageError] = useState<string>();
  const [isEditing, setIsEditing] = useState(false);
  const registration = query.data;
  const lastKnown =
    query.isError && userId
      ? (registration ?? readMeterRegistration(userId))
      : null;
  const status = registration?.status.trim().toUpperCase();
  const canRetry = status === 'REJECTED' || status === 'EXPIRED';

  async function rememberRegistration(next: MeterRegistrationRecord) {
    setStorageError(saveMeterRegistration(userId, next));
    await client.cancelQueries({ queryKey: options.queryKey });
    client.setQueryData(options.queryKey, next);
  }

  async function refreshStatus() {
    reverifyMutation.reset();
    await Promise.all([query.refetch(), selected.refetch()]);
  }

  async function handleReverify() {
    if (
      !registration ||
      !canRetry ||
      query.isFetching ||
      reverifyMutation.isPending
    ) {
      return;
    }
    try {
      const response = await reverifyMutation.mutateAsync({
        registration_id: registration.registrationId,
        meter_id: registration.meterId,
      });
      await rememberRegistration({
        registrationId: response.registration_id,
        meterId: response.meter_id,
        status: response.status,
      });
    } catch {
      // The mutation error is rendered below.
    }
  }

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <CardTitle className="flex items-center gap-2">
          <RadioTower className="size-4 text-brand-primary" />
          Smart meter registration
        </CardTitle>
        <CardDescription>
          {isEditing && !registration
            ? 'Enter your meter ID to request access through DEWA.'
            : 'Connect your utility meter or check a pending DEWA approval request.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {selected.isLoading || (shouldLoad && query.isPending) ? (
          <p className="flex items-center gap-2 text-sm text-text-tertiary">
            <Loader className="size-4 animate-spin" />
            Checking your smart meter...
          </p>
        ) : selected.house ? (
          <div>
            <p className="text-sm font-medium">Smart meter linked</p>
            <p className="mt-1 text-xs text-text-tertiary">
              Meter {selected.house.meterId} is connected to your account.
            </p>
          </div>
        ) : query.isError || selected.error || !userId ? (
          <Alert variant="destructive">
            <AlertDescription>
              Could not confirm your current meter status.
              {lastKnown && (
                <p>
                  Last known status for {lastKnown.meterId}:{' '}
                  {registrationLabel(lastKnown.status)}
                </p>
              )}
              {userId && (
                <Button
                  type="button"
                  variant="link"
                  disabled={query.isFetching}
                  onClick={() => void refreshStatus()}
                >
                  Try again
                </Button>
              )}
            </AlertDescription>
          </Alert>
        ) : isEditing && !registration ? (
          <SmartMeterStep
            onCancel={() => setIsEditing(false)}
            onComplete={async (_status, created) => {
              if (!created) return;
              await rememberRegistration(created);
              setIsEditing(false);
            }}
          />
        ) : registration ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                Meter {registration.meterId}
              </p>
              <p className="mt-1 text-xs text-text-tertiary">
                Registration status: {registrationLabel(registration.status)}
              </p>
            </div>
            {status === 'APPROVED' ? (
              <Badge>Approved</Badge>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void refreshStatus()}
                  disabled={query.isFetching || reverifyMutation.isPending}
                >
                  <RefreshCw className="size-4" />
                  Check DEWA status
                </Button>
                {canRetry && (
                  <Button
                    type="button"
                    onClick={() => void handleReverify()}
                    disabled={query.isFetching || reverifyMutation.isPending}
                  >
                    Retry verification
                  </Button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-text-secondary">
              No meter registration was found. You can connect a meter here.
            </p>
            <Button
              type="button"
              onClick={() => setIsEditing(true)}
              disabled={query.isFetching}
            >
              Register a smart meter
            </Button>
          </div>
        )}

        {storageError ? (
          <Alert variant="destructive">
            <AlertDescription>{storageError}</AlertDescription>
          </Alert>
        ) : null}
        <MeterRequestError error={reverifyMutation.error} />
      </CardContent>
    </Card>
  );
}
