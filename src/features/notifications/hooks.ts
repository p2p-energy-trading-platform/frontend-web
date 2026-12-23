import { useMutation } from '@tanstack/react-query';

import { unsubscribe } from './api';

export function useUnsubscribe() {
  return useMutation({
    mutationFn: ({ token }: { token: string }) => unsubscribe(token),
  });
}
