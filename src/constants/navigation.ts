export const BACK_BUTTON_LAYOUT = {
  // WCAG 2.2 / platform minimum touch target.
  hitSize: 44,
  chevronSize: 12,
  chevronStrokeWidth: 2,
  // Rotating a square's left+bottom borders by 45° draws "<"; this nudges it back to visual centre.
  chevronOffsetX: 3,
  chevronRotation: '45deg',
} as const;
