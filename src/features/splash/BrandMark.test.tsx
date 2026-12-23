import { render, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';

import { SPLASH_COPY } from '@/constants/splash';
import { BrandMark } from '@/features/splash/BrandMark';

describe('BrandMark', () => {
  it('is the OnStar TV logo image for assistive tech', async () => {
    await render(<BrandMark size={200} progress={new Animated.Value(1)} />);
    expect(screen.getByLabelText(SPLASH_COPY.logoLabel)).toBeTruthy();
  });
});
