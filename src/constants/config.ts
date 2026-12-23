/** Behaviour numbers in one place. Change them here, not in components. */

/** Home hero banner on desktop web: time each series stays on screen before the next one slides in. */
export const HERO_AUTOSCROLL_MS = 3200;

/** Phone hero banner (Android/iOS): the agreed 1.75 s per slide. 0cac9e7 slowed the shared constant
    for the desktop theater hero; the phone hero keeps the faster pace it shipped with. */
export const HERO_AUTOSCROLL_PHONE_MS = 1750;

/** Up next (wireframe 3.5): seconds shown on the card before the next episode plays by itself. */
export const UP_NEXT_COUNTDOWN_S = 3;

/** Splash: the whole animation, and the pause after the last frame before the app opens. */
export const SPLASH_DURATION_MS = 1800;

/** Home "Continue watching" bar: how many of the first episodes its muted preview loops through, and how long each plays. */
export const CONTINUE_PREVIEW_EPISODES = 3;
export const CONTINUE_PREVIEW_CLIP_MS = 6000;
