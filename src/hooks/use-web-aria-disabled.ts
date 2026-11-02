import { useEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

/**
 * Web: puts `aria-disabled` on a Pressable's element after each render (6.4-S). react-native-web's
 * Pressable drops the prop (it writes its own `disabled` value there), and its other route also
 * sets the <button>'s `disabled`, which blocks clicks on a dimmed button that must stay pressable.
 * React never writes the attribute while `disabled` is unset, so it stays. No-op on phones.
 */
export function useWebAriaDisabled(ref: RefObject<unknown>, disabled: boolean): void {
  useEffect(() => {
    const element = ref.current as { setAttribute?: (name: string, value: string) => void } | null;
    if (Platform.OS !== 'web' || !element?.setAttribute) return;
    element.setAttribute('aria-disabled', String(disabled));
  });
}
