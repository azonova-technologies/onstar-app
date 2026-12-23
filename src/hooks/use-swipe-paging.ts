import { useEffect, useRef } from 'react';

export const SWIPE_LOCK_PX = 8;
export const SWIPE_THRESHOLD_PX = 48;

function setTouchAction(node: { style?: { touchAction?: string } }, value: string): void {
  if (node.style) node.style.touchAction = value;
}

type SwipeTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'> & { style?: { touchAction?: string } };
type PointerLike = Event & { pointerId: number; pointerType?: string; button?: number; clientX: number; clientY: number };

type Options = {
  /** 'x': a horizontal swipe pages (vertical scrolling stays with the page). 'y': a vertical swipe pages. */
  axis: 'x' | 'y';
  enabled?: boolean;
  /** Gestures that start inside these elements are left to them (a scrolling panel, a scrub bar). */
  ignoreIn?: string;
  /** +1 for a swipe left / up (next), -1 for right / down (previous). */
  onStep: (step: -1 | 1) => void;
};

/**
 * Web: swipe paging for mouse, pen and touch through Pointer Events. After SWIPE_LOCK_PX the
 * gesture locks to an axis; a drag along the paging axis of at least SWIPE_THRESHOLD_PX pages once
 * and the click that ends it is swallowed. A drag on the other axis is ignored, so the page
 * still scrolls. `touch-action` is set on the target (pan-y for 'x', nothing to pan for 'y', and
 * pinch-zoom for both) because the browser decides who owns a touch gesture before the first move
 * event. A second finger makes it a pinch, which never pages. Pass a null target on native.
 */
export function useSwipePaging(target: SwipeTarget | null, { axis, enabled = true, ignoreIn, onStep }: Options): void {
  const handler = useRef(onStep);
  useEffect(() => {
    handler.current = onStep;
  });

  useEffect(() => {
    if (!enabled || !target) return;
    const el = target as SwipeTarget & { setPointerCapture?: (id: number) => void; releasePointerCapture?: (id: number) => void };
    const previousTouchAction = el.style?.touchAction;
    setTouchAction(el, axis === 'x' ? 'pan-y pinch-zoom' : 'pinch-zoom');

    let start: { id: number; x: number; y: number } | null = null;
    let locked = false;
    let suppressClick = false;
    let suppressTimer: ReturnType<typeof setTimeout> | null = null;

    const reset = () => {
      if (start && locked) {
        try {
          el.releasePointerCapture?.(start.id);
        } catch {
          // Already released (pointercancel).
        }
      }
      start = null;
      locked = false;
    };

    const onDown = (event: Event) => {
      const e = event as PointerLike;
      if (start) {
        if (e.pointerType === 'touch') reset(); // A second finger: a pinch, not a swipe.
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (ignoreIn && (e.target as Element | null)?.closest?.(ignoreIn)) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
      locked = false;
    };
    const onMove = (event: Event) => {
      const e = event as PointerLike;
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!locked) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_LOCK_PX) return;
        const along = axis === 'x' ? Math.abs(dx) : Math.abs(dy);
        const across = axis === 'x' ? Math.abs(dy) : Math.abs(dx);
        if (along <= across) {
          start = null; // The other axis: leave it to the page.
          return;
        }
        locked = true;
        // Captured only once it is a drag, so a plain tap still reaches the card underneath.
        try {
          el.setPointerCapture?.(e.pointerId);
        } catch {
          // The pointer is already gone.
        }
      }
      if (e.cancelable) e.preventDefault();
    };
    const onUp = (event: Event) => {
      const e = event as PointerLike;
      if (!start || e.pointerId !== start.id) return;
      const delta = axis === 'x' ? e.clientX - start.x : e.clientY - start.y;
      const wasLocked = locked;
      reset();
      if (!wasLocked || Math.abs(delta) < SWIPE_THRESHOLD_PX) return;
      suppressClick = true;
      // A drag that ends off the target fires no click; do not let the flag eat a later one.
      if (suppressTimer) clearTimeout(suppressTimer);
      suppressTimer = setTimeout(() => (suppressClick = false), 400);
      handler.current(delta < 0 ? 1 : -1);
    };
    const onCancel = (event: Event) => {
      if (start && (event as PointerLike).pointerId === start.id) reset();
    };
    const onClickCapture = (event: Event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.stopPropagation();
      event.preventDefault();
    };
    // Stops the browser's native image drag so a mouse drag reaches the stage.
    const onDragStart = (event: Event) => event.preventDefault();

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('dragstart', onDragStart);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('dragstart', onDragStart);
      if (suppressTimer) clearTimeout(suppressTimer);
      setTouchAction(el, previousTouchAction ?? '');
    };
  }, [target, enabled, axis, ignoreIn]);
}
