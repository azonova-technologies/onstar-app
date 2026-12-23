import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

type Focusable = { focus: () => void; isConnected: boolean };

function readFocused(): Focusable | null {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const element = document.activeElement as (Element & Partial<Focusable>) | null;
  if (!element || element === document.body || typeof element.focus !== 'function') return null;
  return element as Focusable;
}

/**
 * Web only: remembers what had keyboard focus when `active` turned on (the control that opened a
 * panel or sheet) and gives it focus back once `active` turns off, if focus was dropped to the page
 * (Escape closes without anyone else taking focus). Native: nothing.
 */
export function useReturnFocus(active: boolean): void {
  const [wasActive, setWasActive] = useState(false);
  const [opener, setOpener] = useState<Focusable | null>(null);
  // Adjusting state while rendering: read the focused element on the render that opens it, before the dialog moves focus.
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setOpener(readFocused());
  }

  useEffect(() => {
    if (!active || !opener) return;
    return () => {
      // After the close has been drawn: only step in when focus fell back to the page.
      setTimeout(() => {
        if (opener.isConnected && (document.activeElement === document.body || document.activeElement === null)) {
          opener.focus();
        }
      }, 0);
    };
  }, [active, opener]);
}
