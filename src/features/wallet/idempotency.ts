import { useMemo, useRef } from 'react';

/**
 * One idempotency key per request. Retrying the same request (for example after
 * a network error) reuses its key, so billing returns the first deposit or
 * withdrawal instead of creating another; a changed request gets a new key,
 * because billing refuses a reused key with different details.
 */
export function useIdempotencyKey() {
  const current = useRef<{ request: string; key: string } | null>(null);

  return useMemo(
    () => ({
      keyFor(request: unknown): string {
        const serialized = JSON.stringify(request);
        if (current.current?.request !== serialized) {
          current.current = { request: serialized, key: crypto.randomUUID() };
        }
        return current.current.key;
      },
      reset() {
        current.current = null;
      },
    }),
    [],
  );
}
