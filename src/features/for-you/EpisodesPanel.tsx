import { X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EpisodeGrid } from '@/components/ui/EpisodeGrid';
import { Sheet } from '@/components/ui/Sheet';
import { Colors, Layout, Radius, Spacing, Type } from '@/constants/theme';
import { freeEpisodesOf } from '@/features/series/series-detail';
import type { Series } from '@/types/home';

type EpisodesPanelProps = {
  series: Series | null;
  /** Desktop (1024+) shows a side panel; phones and tablets show a ~60% bottom sheet. */
  wide: boolean;
  onClose: () => void;
  onSelect: (seriesId: string, episode: number) => void;
  /** Where Esc is heard; the document on web. Tests pass their own. */
  keyTarget?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | null;
};

function defaultKeyTarget() {
  return Platform.OS === 'web' && typeof document !== 'undefined' ? document : null;
}

/** R13: For You "Episodes" opens over the feed, never a new screen. */
export function EpisodesPanel({ series, wide, onClose, onSelect, keyTarget = defaultKeyTarget() }: EpisodesPanelProps) {
  // Desktop side panel: Esc closes it (the phone sheet is a Modal, which already does). It is handled
  // here, so the For You pop-up underneath stays open.
  const open = wide && series !== null;
  useEffect(() => {
    if (!open || !keyTarget) return;
    const onKey = (event: Event) => {
      if ((event as KeyboardEvent).key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
    };
    keyTarget.addEventListener('keydown', onKey);
    return () => keyTarget.removeEventListener('keydown', onKey);
  }, [open, keyTarget, onClose]);

  const title = series ? `Episodes · ${series.title}` : 'Episodes';
  const grid = series ? (
    <EpisodeGrid
      key={series.id}
      total={series.episodeCount}
      freeUpTo={freeEpisodesOf(series)}
      current={1}
      onSelect={(n) => onSelect(series.id, n)}
    />
  ) : null;

  if (!wide) {
    return (
      <Sheet visible={series !== null} onClose={onClose} title="Episodes" heightFraction={0.6}>
        <Text numberOfLines={1} style={[Type.caption, styles.name]}>
          {series?.title}
        </Text>
        <ScrollView showsVerticalScrollIndicator={false}>{grid}</ScrollView>
      </Sheet>
    );
  }
  if (!series) return null;
  return (
    <View role="dialog" aria-label={title} style={styles.side}>
      <View style={styles.sideHeader}>
        <Text role="heading" aria-level={2} numberOfLines={2} style={[Type.title3, styles.sideTitle]}>
          {title}
        </Text>
        <Pressable role="button" aria-label="Close episodes" onPress={onClose} style={styles.close}>
          <X size={20} color={Colors.dark.text} aria-hidden />
        </Pressable>
      </View>
      <ScrollView>{grid}</ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // A column beside the For You stage (the screen lays out in a row on desktop).
  side: {
    alignSelf: 'stretch',
    width: 380,
    padding: Spacing.three,
    gap: Spacing.three,
    backgroundColor: Colors.dark.backgroundElement,
    borderLeftWidth: 1,
    borderColor: Colors.dark.border,
    borderTopLeftRadius: Radius.lg,
  },
  sideHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { color: Colors.dark.textSecondary, marginBottom: Spacing.two },
  sideTitle: { flex: 1, color: Colors.dark.text },
  close: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
