import { create } from 'zustand';

type ContinueDismissState = {
  /** Series whose Continue bar the viewer closed this session. Memory only: a relaunch brings the bar back. */
  dismissed: Record<string, true>;
  dismiss: (seriesId: string) => void;
};

/**
 * Per-session "×" on the Continue bar, keyed by series id. A different series becoming the resume item
 * shows the bar again. Deliberately separate from watch history and `historyHidden`: nothing is deleted.
 */
export const useContinueDismiss = create<ContinueDismissState>((set) => ({
  dismissed: {},
  dismiss: (seriesId) => set((s) => (s.dismissed[seriesId] ? s : { dismissed: { ...s.dismissed, [seriesId]: true } })),
}));
