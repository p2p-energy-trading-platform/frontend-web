import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from './preferences';

export const notificationPreferencesQueryOptions = queryOptions({
  queryKey: ['notificationPreferences'] as const,
  queryFn: getNotificationPreferences,
  retry: false,
});

export function useNotificationPreferences() {
  return useQuery(notificationPreferencesQueryOptions);
}

export function useSaveNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: (preferences) => {
      queryClient.setQueryData(
        notificationPreferencesQueryOptions.queryKey,
        preferences,
      );
    },
  });
}
