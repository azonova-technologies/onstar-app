import { render, screen } from '@testing-library/react-native';

import { SPLASH_COPY } from '@/constants/splash';
import { BrandMark } from '@/features/splash/BrandMark';

describe('BrandMark', () => {
  it('renders the monogram', async () => {
    await render(<BrandMark />);
    expect(screen.getByText(SPLASH_COPY.logoMonogram, { includeHiddenElements: true })).toBeTruthy();
  });

  it('is hidden from assistive tech (decorative)', async () => {
    await render(<BrandMark />);
    expect(screen.queryByText(SPLASH_COPY.logoMonogram)).toBeNull();
    expect(screen.getByTestId('brand-mark', { includeHiddenElements: true })).toBeTruthy();
  });
});
