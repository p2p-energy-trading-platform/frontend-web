import { createFileRoute } from '@tanstack/react-router';

import UnsubscribeView from '#/components/notification/UnsubscribeView';

export const Route = createFileRoute('/unsubscribe')({
  ssr: false,
  component: UnsubscribeView,
});
