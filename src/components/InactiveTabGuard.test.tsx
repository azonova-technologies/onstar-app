import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { applyInert, InactiveTabGuard } from '@/components/InactiveTabGuard';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

describe('applyInert', () => {
  it('makes a hidden tab inert on web and the showing tab interactive', () => {
    const node: { inert?: boolean } = {};
    applyInert(node, false, 'web');
    expect(node.inert).toBe(true);
    applyInert(node, true, 'web');
    expect(node.inert).toBe(false);
  });

  it('does nothing on iOS / Android or without a node', () => {
    const node: { inert?: boolean } = {};
    applyInert(node, false, 'ios');
    expect(node.inert).toBeUndefined();
    expect(() => applyInert(null, false, 'web')).not.toThrow();
  });
});

describe('InactiveTabGuard', () => {
  it('renders the tab screen inside a full-size wrapper', async () => {
    await render(
      <InactiveTabGuard>
        <Text>Screen</Text>
      </InactiveTabGuard>,
    );
    expect(screen.getByText('Screen')).toBeTruthy();
    expect(screen.getByTestId('inactive-tab-guard')).toHaveStyle({ flex: 1 });
  });
});
