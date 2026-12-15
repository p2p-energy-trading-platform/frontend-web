import { revalidateLogic, useForm } from '@tanstack/react-form';
import { RadioTower, ShieldCheck } from 'lucide-react';

import { RegistrationActions } from './RegistrationActions';
import { Input } from '#/components/ui/input';
import { Card, CardDescription } from '../ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '../ui/field';
import { useInitiateMeterClaim } from '#/features/registration/hooks';
import { smartMeterClaimSchema } from '#/features/registration/schemas';
import type { SmartMeterClaimValues } from '#/features/registration/schemas';
import type { InitiateMeterClaimResponse } from '#/features/registration/api';
import type { MeterRegistrationRecord } from '#/features/registration/storage';
import type { SmartMeterStatus } from './types';
import { formatFieldError, getApiFieldErrors } from '#/lib/form-errors';
import { MeterRequestError } from './MeterRequestError';

const METER_ID_FIELD = 'meter_id';

interface SmartMeterStepProps {
  onComplete: (
    status: SmartMeterStatus,
    registration?: MeterRegistrationRecord,
  ) => Promise<void> | void;
  onCancel?: () => void;
}

export function SmartMeterStep({ onComplete, onCancel }: SmartMeterStepProps) {
  const initiateMeterClaimMutation = useInitiateMeterClaim();

  const meterErrors = getApiFieldErrors(
    initiateMeterClaimMutation.error,
    METER_ID_FIELD,
  );

  const form = useForm({
    defaultValues: { meterId: '' } satisfies SmartMeterClaimValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: smartMeterClaimSchema },
    onSubmit: async ({ value }) => {
      const { meterId } = smartMeterClaimSchema.parse(value);
      let result: InitiateMeterClaimResponse;
      try {
        result = await initiateMeterClaimMutation.mutateAsync({
          meter_id: meterId,
        });
      } catch {
        return;
      }
      await onComplete('pending', {
        registrationId: result.registration_id,
        meterId,
        status: result.status,
      });
    },
  });

  return (
    <>
      {!onCancel && (
        <>
          <h1 className="font-heading text-heading-1 font-bold leading-8">
            Smart Meter
          </h1>

          <p className="mt-1 flex gap-1 text-sm leading-5 text-text-tertiary">
            Send a secure connection request to your utility, or skip this step
            and connect a meter later from your Profile.
          </p>
        </>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
        className={onCancel ? undefined : 'mt-7'}
        noValidate
      >
        <FieldGroup>
          <form.Field name="meterId">
            {(field) => {
              const errors = [
                ...field.state.meta.errors.map(formatFieldError),
                ...meterErrors,
              ];
              const invalid = errors.length > 0;
              return (
                <Field data-invalid={invalid}>
                  <FieldLabel htmlFor={field.name}>Smart Meter ID</FieldLabel>
                  <Input
                    id={field.name}
                    disabled={initiateMeterClaimMutation.isPending}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      initiateMeterClaimMutation.reset();
                      field.handleChange(event.target.value);
                    }}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? 'smartMeterError' : undefined}
                    autoComplete="off"
                    placeholder="MTR-7829-XY"
                    className={onCancel ? undefined : 'h-12 rounded-2xl px-4'}
                  />
                  <FieldDescription className="text-xs">
                    Find this ID below the barcode on the front of your meter.
                  </FieldDescription>
                  <FieldError id="smartMeterError" errors={errors} />
                </Field>
              );
            }}
          </form.Field>
          <MeterRequestError
            error={initiateMeterClaimMutation.error}
            handledFields={[METER_ID_FIELD]}
          />
          {onCancel ? (
            <div className="flex items-start gap-2 rounded-lg bg-brand-primary-muted px-3 py-2.5 text-sm leading-5 text-text-secondary">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-primary" />
              <p>
                Approve the request in your DEWA app. GridX can read your meter
                data but cannot change your settings.
              </p>
            </div>
          ) : (
            <Card className="p-4">
              <CardDescription>
                <div className="flex gap-3">
                  <RadioTower className="mt-0.5 size-5 shrink-0 text-accent" />
                  <div>
                    <p className="text-sm font-semibold">
                      Secure approval request
                    </p>
                    <p className="mt-1 text-xs leading-5 text-text-tertiary">
                      GridX sends an approval request to your utility app. Meter
                      access remains read-only, and no device settings are
                      changed.
                    </p>
                  </div>
                </div>
              </CardDescription>
            </Card>
          )}
          <RegistrationActions
            onCancel={onCancel}
            onSkip={() => void onComplete('skipped')}
            skipIcon={<ShieldCheck className="size-4" />}
            pending={initiateMeterClaimMutation.isPending}
          >
            {initiateMeterClaimMutation.isPending
              ? 'Sending Request...'
              : onCancel
                ? 'Send request'
                : 'Send Connection Request'}
          </RegistrationActions>
        </FieldGroup>
      </form>
    </>
  );
}
