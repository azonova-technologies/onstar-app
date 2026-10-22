import { Pressable, StyleSheet, View } from 'react-native';

import { ONBOARDING_COPY, ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { useTheme } from '@/hooks/use-theme';

type DotIndicatorProps = {
  count: number;
  activeIndex: number;
  onSelect: (index: number) => void;
  /** Accessible name per dot; Home's hero passes its own wording. */
  getLabel?: (slideNumber: number, total: number) => string;
  testIDPrefix?: string;
};

/** Doubles as slide navigation for mouse, keyboard and screen-reader users who can't swipe. */
export function DotIndicator({
  count,
  activeIndex,
  onSelect,
  getLabel = ONBOARDING_COPY.goToSlideLabel,
  testIDPrefix = 'onboarding-dot',
}: DotIndicatorProps) {
  const theme = useTheme();

  return (
    <View role="tablist" style={styles.row}>
      {Array.from({ length: count }, (_, index) => {
        const isActive = index === activeIndex;
        return (
          <Pressable
            key={index}
            role="tab"
            aria-selected={isActive}
            aria-label={getLabel(index + 1, count)}
            onPress={() => onSelect(index)}
            style={styles.hitArea}>
            <View
              testID={`${testIDPrefix}-${index}`}
              style={[
                styles.dot,
                {
                  width: isActive ? ONBOARDING_LAYOUT.activeDotWidth : ONBOARDING_LAYOUT.dotSize,
                  backgroundColor: isActive ? theme.text : theme.textSecondary,
                },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hitArea: {
    minWidth: ONBOARDING_LAYOUT.dotHitSize,
    height: ONBOARDING_LAYOUT.dotHitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    height: ONBOARDING_LAYOUT.dotSize,
    borderRadius: ONBOARDING_LAYOUT.dotSize / 2,
  },
});
