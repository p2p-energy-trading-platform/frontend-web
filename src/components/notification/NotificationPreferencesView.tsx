import { useEffect, useState } from 'react';
import { Bell, Clock3, LockKeyhole, Save } from 'lucide-react';

import {
  defaultNotificationPreferences,
  notificationCategories,
  notificationChannels,
} from '#/features/notifications/preferences';
import type { NotificationPreferences } from '#/features/notifications/preferences';
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from '#/features/notifications/preferences-hooks';
import { Button } from '#/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card';
import { Input } from '#/components/ui/input';
import { Switch } from '#/components/ui/switch';
import { toast } from '#/components/ui/toast';

export default function NotificationPreferencesView() {
  const preferencesQuery = useNotificationPreferences();
  const saveMutation = useSaveNotificationPreferences();
  const [draft, setDraft] = useState<NotificationPreferences>(
    defaultNotificationPreferences,
  );

  useEffect(() => {
    if (preferencesQuery.data) setDraft(preferencesQuery.data);
  }, [preferencesQuery.data]);

  const isLoading = preferencesQuery.isLoading;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 text-text-primary sm:px-6 lg:px-8 lg:py-8">
      <div className="mb-7 max-w-3xl">
        <h1 className="font-heading text-heading-1">
          Notification preferences
        </h1>
        <p className="mt-1 text-sm text-text-tertiary">
          Choose how you hear about account activity, trades and updates.
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-4 text-brand-primary" />
              Notification channels
            </CardTitle>
            <CardDescription>
              Choose which channels can send each type of notification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {preferencesQuery.isError && (
              <p
                role="alert"
                className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                Could not load your saved preferences. You can still edit the
                defaults and try again.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-separate border-spacing-0 text-left text-sm">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="w-[48%] pb-3 pr-4 font-medium text-text-tertiary"
                    >
                      Category
                    </th>
                    {notificationChannels.map((channel) => (
                      <th
                        key={channel.id}
                        scope="col"
                        className="px-3 pb-3 text-center font-medium text-text-tertiary"
                      >
                        {channel.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {notificationCategories.map((category) => {
                    const locked = category.id === 'security';
                    return (
                      <tr
                        key={category.id}
                        className="border-t [&>th]:border-t [&>td]:border-t [&>th]:border-border [&>td]:border-border"
                      >
                        <th
                          scope="row"
                          className="py-4 pr-4 text-left font-medium"
                        >
                          <span className="flex items-center gap-2">
                            {locked && (
                              <LockKeyhole
                                aria-hidden="true"
                                className="size-3.5 text-text-tertiary"
                              />
                            )}
                            {category.label}
                            {locked && (
                              <span className="text-xs font-normal text-text-tertiary">
                                Always on
                              </span>
                            )}
                          </span>
                        </th>
                        {notificationChannels.map((channel) => (
                          <td
                            key={channel.id}
                            className="px-3 py-4 text-center"
                          >
                            <Switch
                              checked={
                                draft.categories[category.id][channel.id]
                              }
                              disabled={
                                locked || isLoading || saveMutation.isPending
                              }
                              aria-label={`${category.label}: ${channel.label}`}
                              onCheckedChange={(checked) => {
                                if (locked) return;
                                setDraft((current) => ({
                                  ...current,
                                  categories: {
                                    ...current.categories,
                                    [category.id]: {
                                      ...current.categories[category.id],
                                      [channel.id]: checked,
                                    },
                                  },
                                }));
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <Clock3 className="size-4 text-brand-primary" />
              Quiet hours
            </CardTitle>
            <CardDescription>
              Pause non-security push notifications during these hours.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label
                className="space-y-2 text-sm font-medium"
                htmlFor="quiet-hours-start"
              >
                <span className="block">Start time</span>
                <Input
                  id="quiet-hours-start"
                  type="time"
                  value={draft.quietHoursStart}
                  disabled={isLoading || saveMutation.isPending}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      quietHoursStart: event.target.value,
                    }))
                  }
                />
              </label>
              <label
                className="space-y-2 text-sm font-medium"
                htmlFor="quiet-hours-end"
              >
                <span className="block">End time</span>
                <Input
                  id="quiet-hours-end"
                  type="time"
                  value={draft.quietHoursEnd}
                  disabled={isLoading || saveMutation.isPending}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      quietHoursEnd: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <label
              className="block max-w-xl space-y-2 text-sm font-medium"
              htmlFor="notification-time-zone"
            >
              <span>Time zone</span>
              <Input
                id="notification-time-zone"
                type="text"
                autoComplete="off"
                placeholder="Asia/Dubai"
                value={draft.timeZone}
                disabled={isLoading || saveMutation.isPending}
                aria-describedby="time-zone-help"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    timeZone: event.target.value,
                  }))
                }
              />
              <span
                id="time-zone-help"
                className="block text-xs font-normal text-text-tertiary"
              >
                Enter an IANA time zone, for example Asia/Dubai or
                Europe/London.
              </span>
            </label>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          {saveMutation.isError && (
            <p role="alert" className="mr-auto text-sm text-destructive">
              Could not save your preferences. Please try again.
            </p>
          )}
          <Button
            type="button"
            disabled={
              isLoading || saveMutation.isPending || !draft.timeZone.trim()
            }
            onClick={async () => {
              try {
                const saved = await saveMutation.mutateAsync({
                  ...draft,
                  timeZone: draft.timeZone.trim(),
                  categories: {
                    ...draft.categories,
                    security: { inApp: true, push: true, email: true },
                  },
                });
                setDraft(saved);
                toast.add({
                  title: 'Notification preferences saved.',
                  type: 'success',
                });
              } catch {
                toast.add({
                  title: 'Could not save notification preferences.',
                  type: 'error',
                });
              }
            }}
          >
            <Save className="size-4" />
            {saveMutation.isPending ? 'Saving…' : 'Save preferences'}
          </Button>
        </div>
      </div>
    </main>
  );
}
