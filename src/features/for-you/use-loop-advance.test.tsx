import { renderHook } from '@testing-library/react-native';

import { isLoopWrap, LOOPS_BEFORE_ADVANCE, useLoopAdvance } from '@/features/for-you/use-loop-advance';

describe('isLoopWrap', () => {
  it.each([
    [0.95, 0.02, true],
    [0.8, 0.2, true],
    [0.5, 0.1, false],
    [0.1, 0.9, false],
    [0.3, 0.4, false],
  ])('%d → %d: %s', (a, b, expected) => expect(isLoopWrap(a, b)).toBe(expected));
});

describe('useLoopAdvance', () => {
  const playOnce = async (rerender: (p: { progress: number }) => Promise<void> | void) => {
    for (const progress of [0.3, 0.7, 0.97, 0.03]) await rerender({ progress });
  };

  it('advances after the fifth completed play, not before', async () => {
    const onAdvance = jest.fn();
    const { rerender } = await renderHook(({ progress }: { progress: number }) => useLoopAdvance({ episodeKey: 'a', progress, enabled: true, onAdvance }), {
      initialProps: { progress: 0 },
    });
    for (let i = 1; i < LOOPS_BEFORE_ADVANCE; i += 1) await playOnce(rerender);
    expect(onAdvance).not.toHaveBeenCalled();
    await playOnce(rerender);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it('counts nothing while disabled', async () => {
    const onAdvance = jest.fn();
    const { rerender } = await renderHook(({ progress }: { progress: number }) => useLoopAdvance({ episodeKey: 'a', progress, enabled: false, onAdvance }), {
      initialProps: { progress: 0 },
    });
    for (let i = 0; i < 6; i += 1) await playOnce(rerender);
    expect(onAdvance).not.toHaveBeenCalled();
  });
});
