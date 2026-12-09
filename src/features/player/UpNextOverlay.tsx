import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SeriesCard } from '@/components/SeriesCard';
import { SeriesPoster } from '@/components/SeriesPoster';
import { UP_NEXT_COPY, UP_NEXT_LAYOUT } from '@/constants/player';
import { PLAYER_COLORS, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { finishedCopy, upNextLabel, type UpNextState } from '@/features/player/up-next';
import { relatedCard } from '@/features/series/RelatedSeries';
import { SeriesButton } from '@/features/series/SeriesButton';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { Series } from '@/types/home';
import type { SeriesEpisode } from '@/types/series';

type UpNextOverlayProps = {
  state: Exclude<UpNextState, { kind: 'none' }>;
  series: Series;
  /** The episode that just finished (on screen, dimmed). */
  endedEpisode: number;
  /** The next episode for the card (its cliffhanger and thumbnail). */
  nextEpisode: SeriesEpisode | null;
  /** The 3 similar series for "You finished it" (3.5-E). */
  similar: readonly Series[];
  /** The countdown is held (focus on the card, a sheet open, the app in the background). */
  paused: boolean;
  /** `phone`: the full-screen Player. `panel`: inside the desktop 9:16 video panel (3.5-C). */
  variant: 'phone' | 'panel';
  /** Width of the player box, for the similar posters. */
  width: number;
  bottomInset?: number;
  /** Native screen reader: focus on appear (3.5-H). */
  playNowRef: RefObject<View | null>;
  /** After Cancel (3.5-H). */
  nextRef: RefObject<View | null>;
  /** "You finished it": focus on appear (3.5-H). */
  headingRef: RefObject<Text | null>;
  onPlayNow: () => void;
  onCancel: () => void;
  onReplay: () => void;
  onOpenSeries: (seriesId: string) => void;
  /** Phone only: desktop is already the Series page. */
  onGoToSeries?: () => void;
  /** Keyboard / screen-reader focus entered or left the Up next buttons (3.5-G). */
  onFocusWithinChange: (inside: boolean) => void;
};

/**
 * Wireframe 3.5 over the finished episode's dimmed last frame: Up next with a text countdown,
 * the post-Cancel controls, or "You finished it" with 3 similar series. No animation anywhere
 * (3.5-J), so Reduce Motion and web (3.2-N) need nothing extra.
 */
export function UpNextOverlay(props: UpNextOverlayProps) {
  const { state, variant, bottomInset = 0 } = props;
  const isPhone = variant === 'phone';
  const padding = isPhone ? Spacing.three : Spacing.two + Spacing.one;
  const focus = useFocusWithin(props.onFocusWithinChange);
  // The desktop panel narrows to ~200 px at 768: side-by-side labels would be cut off there.
  const stacked = props.width < STACK_BELOW;

  return (
    <View
      testID="up-next-overlay"
      style={[
        styles.scrim,
        {
          padding,
          paddingBottom: padding + bottomInset + (isPhone ? Spacing.four : 0),
          justifyContent: state.kind === 'finished' ? 'center' : 'flex-end',
        },
      ]}>
      {state.kind === 'upNext' ? (
        <UpNextCard {...props} state={state} focus={focus} stacked={stacked} />
      ) : state.kind === 'cancelled' ? (
        <View testID="up-next-cancelled" style={styles.block}>
          <Text style={styles.label}>{UP_NEXT_COPY.finishedLabel(props.endedEpisode)}</Text>
          <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
            <StageButton
              testID="up-next-watch-again"
              label={UP_NEXT_COPY.watchAgain}
              accessibilityLabel={UP_NEXT_COPY.watchAgainLabel(props.endedEpisode)}
              variant="outline"
              onPress={props.onReplay}
              focus={focus}
            />
            <StageButton
              testID="up-next-next"
              buttonRef={props.nextRef}
              label={UP_NEXT_COPY.next(state.episode)}
              accessibilityLabel={UP_NEXT_COPY.nextLabel(state.episode)}
              variant="filled"
              onPress={props.onPlayNow}
              focus={focus}
            />
          </View>
        </View>
      ) : (
        <Finished {...props} padding={padding} />
      )}
    </View>
  );
}

type Focus = { onFocus: () => void; onBlur: () => void };

/**
 * Focus inside the overlay's buttons. Moving between two of them blurs one and focuses the other,
 * so a blur only counts once nothing else inside took focus in the same turn.
 */
function useFocusWithin(onChange: (inside: boolean) => void): Focus {
  const inside = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
      // The overlay is going away: whatever had focus here is gone too.
      if (inside.current) callback.current(false);
    },
    [],
  );
  return {
    onFocus: () => {
      if (pending.current) clearTimeout(pending.current);
      pending.current = null;
      if (!inside.current) {
        inside.current = true;
        callback.current(true);
      }
    },
    onBlur: () => {
      if (pending.current) clearTimeout(pending.current);
      pending.current = setTimeout(() => {
        pending.current = null;
        inside.current = false;
        callback.current(false);
      }, 0);
    },
  };
}

function UpNextCard(
  props: UpNextOverlayProps & { state: Extract<UpNextState, { kind: 'upNext' }>; focus: Focus; stacked: boolean },
) {
  const { state, nextEpisode, series, focus, stacked } = props;
  const theme = useTheme();
  const cliffhanger = nextEpisode?.cliffhanger ?? null;
  const thumbnailWidth = UP_NEXT_LAYOUT.thumbnailWidth;

  return (
    <View testID="up-next" style={styles.block}>
      <Text testID="up-next-label" style={styles.label}>
        {upNextLabel(state, props.paused)}
      </Text>
      <View
        testID="up-next-card"
        accessible
        aria-label={UP_NEXT_COPY.cardLabel(state.episode, cliffhanger)}
        style={[styles.card, { backgroundColor: theme.background }]}>
        <SeriesPoster
          posterUrl={nextEpisode?.thumbnailUrl ?? series.posterUrl}
          width={thumbnailWidth}
          height={(thumbnailWidth * 16) / 9}
        />
        <View style={styles.cardText}>
          <Text style={[styles.cardEpisode, { color: theme.text }]}>{UP_NEXT_COPY.cardEpisode(state.episode)}</Text>
          {cliffhanger ? (
            <Text testID="up-next-cliffhanger" numberOfLines={2} style={[styles.cardLine, { color: theme.textSecondary }]}>
              {cliffhanger}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.buttons, stacked ? styles.buttonsStacked : null]}>
        <StageButton
          testID="up-next-play-now"
          buttonRef={props.playNowRef}
          label={UP_NEXT_COPY.playNow}
          accessibilityLabel={UP_NEXT_COPY.playNowLabel(state.episode)}
          variant="filled"
          onPress={props.onPlayNow}
          focus={focus}
        />
        <StageButton
          testID="up-next-cancel"
          label={state.autoplayOff ? UP_NEXT_COPY.dismiss : UP_NEXT_COPY.cancel}
          accessibilityLabel={state.autoplayOff ? UP_NEXT_COPY.dismissLabel : UP_NEXT_COPY.cancelLabel}
          variant="outline"
          onPress={props.onCancel}
          focus={focus}
        />
      </View>
    </View>
  );
}

function Finished(props: UpNextOverlayProps & { padding: number }) {
  const { series, similar, width, padding, headingRef } = props;
  const theme = useTheme();
  const copy = finishedCopy(series);
  const panelPadding = Spacing.three;
  const gap = Spacing.two + Spacing.one;
  const inner = width - 2 * padding - 2 * panelPadding;
  const cardWidth = Math.max(40, Math.floor((inner - 2 * gap) / 3));

  return (
    <ScrollView
      testID="up-next-finished"
      style={styles.finishedScroll}
      contentContainerStyle={styles.finishedContent}
      showsVerticalScrollIndicator={false}>
      <View style={[styles.panel, { backgroundColor: theme.background, padding: panelPadding }]}>
        <Text
          ref={headingRef}
          role="heading"
          aria-level={2}
          tabIndex={-1}
          style={[styles.heading, { color: theme.text }]}>
          {copy.heading}
        </Text>
        <Text testID="up-next-finished-body" style={[styles.body, { color: theme.textSecondary }]}>
          {copy.body}
        </Text>
        {similar.length > 0 ? (
          <View testID="up-next-similar" style={styles.similarSection}>
            <Text role="heading" aria-level={3} style={[styles.similarHeading, { color: theme.text }]}>
              {SERIES_COPY.relatedDesktop}
            </Text>
            <View style={[styles.similarRow, { gap }]}>
              {similar.map((item) => (
                <SeriesCard key={item.id} card={relatedCard(item)} width={cardWidth} onPress={props.onOpenSeries} />
              ))}
            </View>
          </View>
        ) : null}
        <View style={styles.finishedButtons}>
          <SeriesButton
            testID="up-next-finished-replay"
            label={UP_NEXT_COPY.watchAgain}
            accessibilityLabel={UP_NEXT_COPY.watchAgainLabel(props.endedEpisode)}
            variant="outline"
            grow
            onPress={props.onReplay}
          />
          {props.onGoToSeries ? (
            <SeriesButton
              testID="up-next-go-to-series"
              label={UP_NEXT_COPY.goToSeries}
              variant="primary"
              grow
              onPress={props.onGoToSeries}
            />
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

type StageButtonProps = {
  label: string;
  accessibilityLabel: string;
  variant: 'filled' | 'outline';
  onPress: () => void;
  focus: Focus;
  buttonRef?: RefObject<View | null>;
  testID?: string;
  children?: ReactNode;
};

/** Narrower than this, the two stage buttons stack. */
const STACK_BELOW = 300;

/** White on the dark stage in both themes, like the Player's controls (wireframe 3.5). */
function StageButton({ label, accessibilityLabel, variant, onPress, focus, buttonRef, testID }: StageButtonProps) {
  const filled = variant === 'filled';
  return (
    <Pressable
      ref={buttonRef}
      testID={testID}
      role="button"
      aria-label={accessibilityLabel}
      onPress={onPress}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      style={(state) => [
        styles.stageButton,
        filled ? styles.stageButtonFilled : styles.stageButtonOutline,
        { opacity: pressableOpacity(state) },
      ]}>
      <Text numberOfLines={1} style={[styles.stageButtonText, { color: filled ? PLAYER_COLORS.onAccent : PLAYER_COLORS.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: UP_NEXT_LAYOUT.scrim,
  },
  block: {
    gap: UP_NEXT_LAYOUT.cardGap,
  },
  label: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.mono,
    fontSize: UP_NEXT_LAYOUT.labelFontSize,
    fontWeight: '700',
    letterSpacing: UP_NEXT_LAYOUT.labelLetterSpacing,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    borderRadius: UP_NEXT_LAYOUT.cardRadius,
  },
  cardText: {
    flex: 1,
    gap: Spacing.one,
  },
  cardEpisode: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize,
    fontWeight: '800',
  },
  cardLine: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.metaFontSize,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two + Spacing.one,
  },
  buttonsStacked: {
    flexDirection: 'column',
    gap: Spacing.two,
  },
  stageButton: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: UP_NEXT_LAYOUT.buttonHeight,
    paddingHorizontal: Spacing.two,
    borderRadius: SERIES_LAYOUT.buttonRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageButtonFilled: {
    backgroundColor: PLAYER_COLORS.accent,
  },
  stageButtonOutline: {
    borderWidth: 1.5,
    borderColor: PLAYER_COLORS.text,
  },
  stageButtonText: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
  finishedScroll: {
    flexGrow: 0,
  },
  finishedContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  panel: {
    borderRadius: UP_NEXT_LAYOUT.cardRadius,
    gap: Spacing.two + Spacing.one,
  },
  heading: {
    fontFamily: Fonts.sans,
    fontSize: UP_NEXT_LAYOUT.headingFontSize,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
  },
  similarSection: {
    gap: Spacing.two,
  },
  similarHeading: {
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
  similarRow: {
    flexDirection: 'row',
  },
  // Stacked: "Go to series page" wraps beside Watch again at 375 px (found in the browser check).
  finishedButtons: {
    gap: Spacing.two,
  },
});
