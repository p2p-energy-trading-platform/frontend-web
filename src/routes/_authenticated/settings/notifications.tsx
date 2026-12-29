import NotificationPreferencesView from '#/components/notification/NotificationPreferencesView';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/settings/notifications')({
  component: NotificationPreferencesView,
});
