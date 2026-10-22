import { useState, type ReactElement, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { ChevronIcon } from '@/components/icons/ChevronIcon';
import { FOR_YOU_COPY, FOR_YOU_LAYOUT } from '@/constants/for-you';
import { Fonts, Spacing } from '@/constants/theme';
import { isInPlayerWindow } from '@/features/for-you/feed-navigation';
import { useWheelPaging } from '@/features/for-you/use-wheel-paging';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';

type ForYouDesktopStageProps = {
  /** Window-based guess so the player draws on the first frame; `onLayout` refines it. */
  estimatedHeight: number;
  pageCount: number;
  activeIndex: number;
  enabled: boolean;
  keyForPage: (index: number) => string;
  renderPage: (index: number, width: number, height: number) => ReactElement;
  /** The active series' rail, drawn beside the player (null on the end page). */
  rail: ReactNode;
  onStep: (step: -1 | 1) => void;
};

/** Card height for the room available: fills the stage, within sensible limits. */
export function wideCardHeight(stageHeight: number): number {
  const room = stageHeight - FOR_YOU_LAYOUT.wideVerticalRoom;
  return Math.max(FOR_YOU_LAYOUT.wideMinCardHeight, Math.min(FOR_YOU_LAYOUT.wideMaxCardHeight, room));
}

/**
 * ≥ 768 px: one centred 9:16 player, the action rail beside it, previous / next buttons, and the
 * keyboard hint under it (pattern from the desktop Player, wireframe page 8). Cards in the
 * preload window stay mounted but hidden so the next swipe starts instantly.
 */
export function ForYouDesktopStage({ estimatedHeight, pageCount, activeIndex, enabled, keyForPage, renderPage, rail, onStep }: ForYouDesktopStageProps) {
  const theme = useTheme();
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const stageHeight = measuredHeight > 0 ? measuredHeight : estimatedHeight;
  const [stageNode, setStageNode] = useState<EventTarget | null>(null);

  useWheelPaging(Platform.OS === 'web' ? stageNode : null, enabled, onStep);

  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    if (nativeEvent.layout.height > 0 && nativeEvent.layout.height !== measuredHeight) {
      setMeasuredHeight(nativeEvent.layout.height);
    }
  };

  const cardHeight = wideCardHeight(stageHeight);
  const cardWidth = Math.round(cardHeight * FOR_YOU_LAYOUT.aspectRatio);
  const mounted = Array.from({ length: pageCount }, (_, index) => index).filter((index) =>
    isInPlayerWindow(index, activeIndex),
  );

  return (
    <View
      ref={(node) => setStageNode(node as unknown as EventTarget | null)}
      style={styles.stage}
      onLayout={onLayout}
      testID="for-you-desktop-stage">
      {stageHeight > 0 ? (
        <View style={styles.row}>
          <View style={styles.playerColumn}>
            <View style={{ width: cardWidth, height: cardHeight }} testID="for-you-player-box">
              {mounted.map((index) => {
                const isActive = index === activeIndex;
                return (
                  <View
                    key={keyForPage(index)}
                    aria-hidden={!isActive}
                    importantForAccessibility={isActive ? 'auto' : 'no-hide-descendants'}
                    style={[styles.layer, { borderRadius: FOR_YOU_LAYOUT.buttonRadius + 4 }, isActive ? null : styles.hiddenLayer]}>
                    {renderPage(index, cardWidth, cardHeight)}
                  </View>
                );
              })}
            </View>
            <Text style={[styles.hint, { color: theme.textSecondary, maxWidth: cardWidth }]}>{FOR_YOU_COPY.keyboardHint}</Text>
          </View>

          <View style={[styles.side, { height: cardHeight }]}>
            <View>{rail}</View>
            <View style={styles.stepButtons}>
              <StepButton
                label={FOR_YOU_COPY.previous}
                disabled={activeIndex <= 0}
                onPress={() => onStep(-1)}
                testID="previous-series">
                <ChevronIcon direction="up" color={theme.text} />
              </StepButton>
              <StepButton
                label={FOR_YOU_COPY.next}
                disabled={activeIndex >= pageCount - 1}
                onPress={() => onStep(1)}
                testID="next-series">
                <ChevronIcon direction="down" color={theme.text} />
              </StepButton>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

type StepButtonProps = {
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
  children: ReactNode;
};

function StepButton({ label, disabled, onPress, testID, children }: StepButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={(state) => [styles.step, { borderColor: theme.text, opacity: pressableOpacity(state, disabled) }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: FOR_YOU_LAYOUT.wideStageGap,
  },
  playerColumn: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  layer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  hiddenLayer: {
    opacity: 0,
    pointerEvents: 'none',
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: FOR_YOU_LAYOUT.hintFontSize,
    textAlign: 'center',
  },
  side: {
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
  },
  stepButtons: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  step: {
    width: FOR_YOU_LAYOUT.minTouchTarget + 4,
    height: FOR_YOU_LAYOUT.minTouchTarget + 4,
    borderRadius: (FOR_YOU_LAYOUT.minTouchTarget + 4) / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
