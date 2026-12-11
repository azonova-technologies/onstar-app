import { create } from 'zustand';

import type { TopNavId } from '@/types/app-nav';

/** A top-bar item a desktop panel drops down from: a link, the search field, VIP or the avatar. */
export type NavAnchor = TopNavId | 'search' | 'vip';

/** Where an anchor sits in the window, horizontally. */
export type AnchorBox = { x: number; width: number };

type NavChromeState = {
  /** Desktop top nav: false = transparent over the Home hero, true = solid (after scrolling). */
  solid: boolean;
  setSolid: (solid: boolean) => void;
  /** Reported by the top bar, read by the panel that drops down under each item. */
  anchors: Partial<Record<NavAnchor, AnchorBox>>;
  setAnchor: (id: NavAnchor, box: AnchorBox) => void;
};

/** Shared between Home (reports scroll), the desktop top navigation (draws itself) and its panels. */
export const useNavChrome = create<NavChromeState>((set) => ({
  solid: false,
  setSolid: (solid) => set((s) => (s.solid === solid ? s : { solid })),
  anchors: {},
  setAnchor: (id, box) =>
    set((s) => {
      const old = s.anchors[id];
      return old && old.x === box.x && old.width === box.width ? s : { anchors: { ...s.anchors, [id]: box } };
    }),
}));
