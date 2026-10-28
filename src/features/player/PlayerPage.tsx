import type { ReactNode, RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { LockIcon } from '@/components/icons/LockIcon';
import { PHONE_PLAYER_COPY } from '@/constants/player';
import { PLAYER_COLORS, PLAYER_COPY, SERIES_COPY, SERIES_LAYOUT } from '@/constants/series';
import { Fonts, Spacing } from '@/constants/theme';
import { ActionRail } from '@/features/for-you/ActionRail';
import { SeriesPlayer } from '@/features/player/SeriesPlayer';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { Series } from '@/types/home';
import type { PlaybackSpeed } from '@/types/series';

const IS_WEB = Platform.OS === 'web';

export type PlayerPageProps = {
  series: Series;
  episode: number;
  isLocked: boolean;
  width: number;
  height: number;
  /** The page on screen. Others are preloaded (player, paused, no controls) or a dark tile. */
  isActive: boolean;
  hasPlayer: boolean;
  /** Screen hidden, app in background, or a sheet over the video. */
  suspended: boolean;
  source: string | null;
  startAt: number;
  speed: PlaybackSpeed;
  caption: { text: string; label: string };
  keyboardEnabled: boolean;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onProgress: (seconds: number, duration: number) => void;
  onPlayingChange: (isPlaying: boolean) => void;
  onSeeked: () => void;
  onEnded: () => boolean;
  onComingSoon: (message: string) => void;
  onLike: () => void;
  onEpisodes: () => void;
  /** The rail's Episodes button on the active page: the Episodes sheet returns focus to it (3.3). */
  episodesButtonRef: RefObject<View | null>;
  onShare: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onUnlock: () => void;
  /** Up next / "You finished it" over the finished episode (3.5). Active page only. */
  cover?: ReactNode;
  onReplay?: () => void;
  playRequest?: { id: number; fromStart: boolean };
};

/**
 * One episode in the phone Player pager (wireframe 3.2): the stage video with the action rail,
 * the Next line and the controls, or the locked state for a locked episode.
 */
export function PlayerPage(props: PlayerPageProps) {
  const { series, episode, isActive, width, height } = props;
  const hidden = !isActive;

  return (
    <View
      testID={`player-page-${episode}`}
      style={[styles.page, { width, height }]}
      // Off-screen pages aren't read or reached (they hold no controls either).
      {...(hidden
        ? IS_WEB
          ? { 'aria-hidden': true }
          : { importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true }
        : null)}>
      {props.isLocked ? (
        <LockedTile episode={episode} isActive={isActive} onUnlock={props.onUnlock} />
      ) : props.hasPlayer ? (
        <SeriesPlayer
          testID={isActive ? 'player-video' : undefined}
          variant="stage"
          source={props.source}
          mediaKey={`${series.id}:${episode}`}
          // Reduce Motion doesn't stop an episode the viewer chose; preloaded neighbours stay paused (3.2-J).
          autoPlay
          isActive={isActive}
          suspended={props.suspended}
          startAt={props.startAt}
          label={PLAYER_COPY.region(series.title, episode)}
          speed={props.speed}
          onSpeedChange={props.onSpeedChange}
          onProgress={isActive ? props.onProgress : undefined}
          onPlayingChange={isActive ? props.onPlayingChange : undefined}
          onSeeked={props.onSeeked}
          onEnded={props.onEnded}
          onComingSoon={props.onComingSoon}
          onDoubleTap={props.onLike}
          caption={props.caption}
          cover={props.cover}
          onReplay={props.onReplay}
          playRequest={props.playRequest}
          episodeActions={{ onNext: props.onNext, onPrevious: props.onPrevious }}
          keyboard={{
            enabled: props.keyboardEnabled,
            onNextEpisode: props.onNext,
            onPreviousEpisode: props.onPrevious,
          }}
          overlay={
            isActive ? (
              <ActionRail
                series={series}
                tone="overlay"
                onEpisodes={props.onEpisodes}
                onShare={props.onShare}
                episodesRef={props.episodesButtonRef}
              />
            ) : null
          }
        />
      ) : (
        <View aria-hidden style={styles.tile} />
      )}
    </View>
  );
}

type LockedTileProps = { episode: number; isActive: boolean; onUnlock: () => void };

/** A locked episode in the pager: never plays; its button reopens the Unlock sheet (3.2 §1.1). */
function LockedTile({ episode, isActive, onUnlock }: LockedTileProps) {
  return (
    <View testID={`locked-page-${episode}`} style={styles.locked}>
      <View style={styles.lockCircle}>
        <LockIcon color={PLAYER_COLORS.text} size={28} />
      </View>
      <Text role={isActive ? 'heading' : undefined} aria-level={2} style={styles.lockedTitle}>
        {SERIES_COPY.lockedTitle(episode)}
      </Text>
      <Text style={styles.lockedBody}>{PHONE_PLAYER_COPY.lockedTileBody}</Text>
      {isActive ? (
        <Pressable
          role="button"
          testID="locked-page-unlock"
          aria-label={PHONE_PLAYER_COPY.unlockButtonLabel(episode)}
          onPress={onUnlock}
          style={(state) => [styles.unlock, { opacity: pressableOpacity(state) }]}>
          <Text style={styles.unlockText}>{PHONE_PLAYER_COPY.unlockButton}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: PLAYER_COLORS.stage,
    overflow: 'hidden',
  },
  tile: {
    flex: 1,
    backgroundColor: PLAYER_COLORS.stage,
  },
  locked: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  lockCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    borderColor: PLAYER_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitle: {
    color: PLAYER_COLORS.text,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.sectionTitleFontSize + 2,
    fontWeight: '800',
  },
  lockedBody: {
    color: PLAYER_COLORS.textSecondary,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    textAlign: 'center',
  },
  unlock: {
    minHeight: SERIES_LAYOUT.minTouchTarget,
    minWidth: 160,
    paddingHorizontal: Spacing.four,
    borderRadius: SERIES_LAYOUT.buttonRadius,
    backgroundColor: PLAYER_COLORS.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockText: {
    color: PLAYER_COLORS.stage,
    fontFamily: Fonts.sans,
    fontSize: SERIES_LAYOUT.bodyFontSize,
    fontWeight: '700',
  },
});
