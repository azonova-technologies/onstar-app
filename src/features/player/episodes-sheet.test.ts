import { episodeKeyAction, episodesSheetSubtitle } from '@/features/player/episodes-sheet';
import { playerShortcutsOn } from '@/features/player/phone-player';
import { makeSeries } from '@/test-utils/series';

describe('episodesSheetSubtitle (3.3-D)', () => {
  it('completed: "[Title] · 60 episodes · Completed"', () => {
    const series = makeSeries({ title: 'The CEO’s Secret Bride', episodeCount: 60, releasedEpisodeCount: 60, status: 'completed' });
    expect(episodesSheetSubtitle(series)).toBe('The CEO’s Secret Bride · 60 episodes · Completed');
  });

  it('ongoing: released of planned, like the grid (3.1-W)', () => {
    const series = makeSeries({ title: 'Monsoon Hearts', episodeCount: 50, releasedEpisodeCount: 20, status: 'ongoing' });
    expect(episodesSheetSubtitle(series)).toBe('Monsoon Hearts · 20 of 50 released · Ongoing');
  });
});

describe('episodeKeyAction (3.3 behaviour)', () => {
  it('locked wins over everything: only the toast', () => {
    expect(episodeKeyAction({ number: 13, isLocked: true }, 12)).toBe('locked');
    // Even a locked current episode (opened by URL) never navigates.
    expect(episodeKeyAction({ number: 13, isLocked: true }, 13)).toBe('locked');
  });

  it('the current episode just closes; any other open one jumps', () => {
    expect(episodeKeyAction({ number: 12, isLocked: false }, 12)).toBe('current');
    expect(episodeKeyAction({ number: 7, isLocked: false }, 12)).toBe('open');
  });
});

describe('playerShortcutsOn (3.3: off while a sheet is open)', () => {
  it('web, visible and no sheet only', () => {
    expect(playerShortcutsOn({ isWeb: true, isVisible: true, modalOpen: false })).toBe(true);
    expect(playerShortcutsOn({ isWeb: true, isVisible: true, modalOpen: true })).toBe(false);
    expect(playerShortcutsOn({ isWeb: true, isVisible: false, modalOpen: false })).toBe(false);
    expect(playerShortcutsOn({ isWeb: false, isVisible: true, modalOpen: false })).toBe(false);
  });
});
