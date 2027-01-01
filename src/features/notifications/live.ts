import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { toast } from '#/components/ui/toast';
import { useRealtimeTopic } from '#/lib/realtime/use-topic';
import { notificationKeys } from './hooks';

const MAX_SEEN_EVENTS = 500;

const eventSchema = z.object({
  eventId: z.string(),
  notification: z
    .object({ type: z.string(), title: z.string(), body: z.string() })
    .optional(),
});

/*
 * Keeps the bell and the lists live. The inbox (REST) is the source of truth,
 * so an event only means "fetch again". Call once, in the signed-in layout.
 */
export function useLiveNotifications(): void {
  const queryClient = useQueryClient();
  // one set per cache, so duplicates are still known after a remount
  const seen = getSeen(queryClient);

  const resync = () =>
    void queryClient.invalidateQueries({ queryKey: notificationKeys.all });

  useRealtimeTopic('user.self', (message) => {
    if (message.kind === 'subscribed') {
      resync();
      return;
    }
    if (message.kind !== 'event') return;
    if (!message.event.startsWith('notification.')) return;

    const parsed = eventSchema.safeParse(message.payload);
    if (!parsed.success || seen.has(parsed.data.eventId)) return;

    seen.add(parsed.data.eventId);
    // a Set keeps insertion order, so the first entry is the oldest
    if (seen.size > MAX_SEEN_EVENTS) {
      seen.delete(seen.values().next().value as string);
    }

    resync();

    const item = parsed.data.notification;
    if (
      message.event === 'notification.created' &&
      item &&
      item.type !== 'order.placed' &&
      document.visibilityState === 'visible'
    ) {
      toast.add({ title: item.title, description: item.body });
    }
  });
}

const seenByCache = new WeakMap<object, Set<string>>();

function getSeen(cache: object): Set<string> {
  let seen = seenByCache.get(cache);
  if (!seen) {
    seen = new Set();
    seenByCache.set(cache, seen);
  }
  return seen;
}
