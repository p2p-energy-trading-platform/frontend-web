import { FieldError } from '#/components/ui/field';
import { ApiError } from '#/lib/api-client';
import { getGeneralFormError, getRequestIdError } from '#/lib/form-errors';

function getMeterError(error: unknown, handledFields: string[]) {
  if (error instanceof ApiError && error.status === 409) {
    return 'A smart meter is already linked to your account.';
  }

  const message = getGeneralFormError(error, handledFields);
  // Leave globally handled failures to the toast, including 503 and 504.
  if (
    message !== undefined &&
    error instanceof ApiError &&
    error.status >= 500
  ) {
    return 'Unable to send the meter request. Please try again later.';
  }
  return message;
}

export function MeterRequestError({
  error,
  handledFields = [],
}: {
  error: unknown;
  handledFields?: string[];
}) {
  const message = getMeterError(error, handledFields);
  const requestId = getRequestIdError(error);

  return (
    <>
      {message && <FieldError>{message}</FieldError>}
      {requestId && <p className="text-xs text-text-disabled">{requestId}</p>}
    </>
  );
}
