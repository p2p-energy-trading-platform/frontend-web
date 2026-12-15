import { useMutation, queryOptions } from '@tanstack/react-query';

import {
  getMyRegistration,
  initiateMeterClaim,
  reverifyRegistration,
} from './api';

export function useInitiateMeterClaim() {
  return useMutation({
    mutationFn: initiateMeterClaim,
  });
}

export function useReverifyRegistration() {
  return useMutation({
    mutationFn: reverifyRegistration,
  });
}

export function myRegistrationOptions(userId: string | undefined) {
  return queryOptions({
    queryKey: ['registration', 'me', userId] as const,
    queryFn: getMyRegistration,
    retry: false,
    staleTime: 0,
  });
}
