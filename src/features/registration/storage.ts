export interface MeterRegistrationRecord {
  registrationId: string;
  meterId: string;
  status: string;
}

function storageKey(userId: string) {
  return `gridx.smartMeterRegistration.${userId}`;
}

export function readMeterRegistration(
  userId: string,
): MeterRegistrationRecord | null {
  try {
    const stored = window.localStorage.getItem(storageKey(userId));
    if (!stored) return null;

    const value: unknown = JSON.parse(stored);
    if (
      typeof value !== 'object' ||
      value === null ||
      !('registrationId' in value) ||
      typeof value.registrationId !== 'string' ||
      !('meterId' in value) ||
      typeof value.meterId !== 'string' ||
      !('status' in value) ||
      typeof value.status !== 'string'
    ) {
      return null;
    }

    return {
      registrationId: value.registrationId,
      meterId: value.meterId,
      status: value.status,
    };
  } catch {
    return null;
  }
}

export function saveMeterRegistration(
  userId: string | undefined,
  registration: MeterRegistrationRecord,
): string | undefined {
  if (userId) {
    try {
      window.localStorage.setItem(
        storageKey(userId),
        JSON.stringify(registration),
      );
      return;
    } catch {
      // The claim already succeeded. A storage failure must not trigger a retry.
    }
  }
  return 'Your request was sent, but this browser could not save a copy. Check your profile for the latest status.';
}
