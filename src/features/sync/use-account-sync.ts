import type { QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { COLLECTION_QUERY_KEY } from '@/constants/genre';
import { HOME_FEED_QUERY_KEY } from '@/constants/home';
import { SERIES_QUERY_KEY } from '@/constants/series';
import { createSyncEngine } from '@/features/sync/sync-engine';
import { storeLocal } from '@/features/sync/sync-local';
import { setSyncHandler } from '@/features/sync/sync-notify';
import { supabaseRemote } from '@/features/sync/sync-remote';
import { catalogueSource } from '@/lib/catalogue-source';
import { useAuthStore } from '@/store/auth';

let engine: ReturnType<typeof createSyncEngine> | null = null;

/**
 * Mount once in the root layout (W3). While a session exists (guests included) and the catalogue is
 * live, My List, likes and watch progress are pulled, merged and kept in step with Supabase. In mock
 * mode, with no session, or while Supabase is unreachable, the app runs on the device alone.
 */
export function useAccountSync(queryClient: QueryClient): void {
  const userId = useAuthStore((state) => state.session?.user.id ?? null);
  const isAnonymous = useAuthStore((state) => state.session?.user.is_anonymous === true);

  useEffect(() => {
    if (catalogueSource() !== 'live' || !userId) return undefined;
    engine ??= createSyncEngine({
      remote: supabaseRemote,
      local: storeLocal,
      // Home's Continue watching, the Series page and genre collections read progress through queries.
      onPulled: () => {
        for (const queryKey of [HOME_FEED_QUERY_KEY, [COLLECTION_QUERY_KEY], [SERIES_QUERY_KEY]]) {
          void queryClient.invalidateQueries({ queryKey });
        }
      },
    });
    const active = engine;
    setSyncHandler({ notify: active.notify, flushAll: active.flushAll });
    void active.start({ id: userId, isAnonymous });
    return () => {
      active.stop();
      setSyncHandler(null);
    };
  }, [userId, isAnonymous, queryClient]);

  // Back in the foreground / back online: send what was waiting.
  useEffect(() => {
    if (catalogueSource() !== 'live') return undefined;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void engine?.flush();
    });
    const onOnline = () => void engine?.flush();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', onOnline);
    return () => {
      subscription.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', onOnline);
    };
  }, []);
}
