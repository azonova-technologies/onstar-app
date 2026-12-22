import { ROUTES } from '@/constants/routes';
import { fetchPreferences } from '@/lib/profile-preferences';
import { supabase } from '@/lib/supabase';

/**
 * Where a launch-origin sign-in goes next: Home when the signed-in profile already has genres
 * (a returning user), the Taste picker otherwise. Anything that can't be read falls back to the
 * Taste picker, the first-run default.
 */
export async function resolvePostSignInRoute(): Promise<typeof ROUTES.home | typeof ROUTES.tastePicker> {
  try {
    const { data, error } = await supabase.auth.getSession();
    const userId = error ? undefined : data.session?.user.id;
    if (!userId) return ROUTES.tastePicker;
    const { genres } = await fetchPreferences(userId);
    return genres.length > 0 ? ROUTES.home : ROUTES.tastePicker;
  } catch {
    return ROUTES.tastePicker;
  }
}
