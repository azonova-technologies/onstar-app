import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Sign-in must never be retried silently — a retry could open a second Google window.
      mutations: { retry: false },
    },
  });
}
