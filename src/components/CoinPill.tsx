import { StyleSheet, Text, View } from 'react-native';

import { CoinIcon } from '@/components/icons/CoinIcon';
import { APP_NAV_COPY, APP_NAV_LAYOUT, DUMMY_COIN_BALANCE } from '@/constants/app-nav';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Visual only (brief): shows a balance and does nothing on press, so assistive tech gets
 * an image with a name ("120 coins") rather than a control that can't be used.
 */
export function CoinPill() {
  const theme = useTheme();

  return (
    <View
      accessible
      role="img"
      aria-label={APP_NAV_COPY.coinBalanceLabel(DUMMY_COIN_BALANCE)}
      style={[styles.pill, { borderColor: theme.text }]}>
      <CoinIcon color={theme.text} />
      <Text aria-hidden style={[styles.count, { color: theme.text }]}>
        {DUMMY_COIN_BALANCE}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    height: APP_NAV_LAYOUT.controlHeight,
    paddingHorizontal: Spacing.three - Spacing.one,
    borderRadius: APP_NAV_LAYOUT.controlRadius,
    borderWidth: APP_NAV_LAYOUT.borderWidth,
  },
  count: {
    fontFamily: Fonts.sans,
    fontSize: APP_NAV_LAYOUT.linkFontSize,
    fontWeight: '700',
  },
});
