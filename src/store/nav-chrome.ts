import { create } from 'zustand';

type NavChromeState = {
  /** Desktop top nav: false = transparent over the Home hero, true = solid (after scrolling). */
  solid: boolean;
  setSolid: (solid: boolean) => void;
};

/** Shared between Home (reports scroll) and the desktop top navigation (draws itself). */
export const useNavChrome = create<NavChromeState>((set) => ({ solid: false, setSolid: (solid) => set((s) => (s.solid === solid ? s : { solid })) }));
