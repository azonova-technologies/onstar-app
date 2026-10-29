import { QueryClient } from '@tanstack/react-query';

import { PROFILE_QUERY_RETRY } from '@/constants/profile';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Sign-in must never be retried silently — a retry could open a second Google window.
      mutations: { retry: false },
    },
  });
}

/**
 * Profile reads retry once (6.2-P, 6.1 §10 item 8) instead of the default three, unless the client
 * has retries switched off (as the tests do).
 */
export function profileQueryRetry(client: QueryClient): number | false {
  return client.getDefaultOptions().queries?.retry === false ? false : PROFILE_QUERY_RETRY;
}
