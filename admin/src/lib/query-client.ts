import { QueryClient } from '@tanstack/react-query';

/** One shared cache, so signing out can wipe everything the previous admin loaded. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});
