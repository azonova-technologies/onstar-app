import { Lock } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GenreChip } from '@/components/ui/Genre';
import { Colors, Layout, Radius, Spacing, Type } from '@/constants/theme';

type EpisodeGridProps = {
  total: number;
  /** Episodes above this number are locked. */
  freeUpTo: number;
  current: number;
  onSelect: (episode: number) => void;
  /** Episodes per range chip. */
  rangeSize?: number;
  columns?: number;
};

/** Numbered episode grid with range chips ("1–30", "31–60") and a lock state. */
export function EpisodeGrid({ total, freeUpTo, current, onSelect, rangeSize = 30, columns = 6 }: EpisodeGridProps) {
  const ranges = useMemo(() => {
    const out: { from: number; to: number }[] = [];
    for (let from = 1; from <= total; from += rangeSize) out.push({ from, to: Math.min(total, from + rangeSize - 1) });
    return out;
  }, [total, rangeSize]);
  const [rangeIndex, setRangeIndex] = useState(() => Math.max(0, ranges.findIndex((r) => current >= r.from && current <= r.to)));
  const range = ranges[rangeIndex] ?? ranges[0];
  const numbers = range ? Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i) : [];

  return (
    <View style={styles.wrap}>
      {ranges.length > 1 ? (
        <View role="radiogroup" aria-label="Episode ranges" style={styles.ranges}>
          {ranges.map((r, i) => (
            <GenreChip key={r.from} label={`${r.from}–${r.to}`} selected={i === rangeIndex} onPress={() => setRangeIndex(i)} />
          ))}
        </View>
      ) : null}
      <View role="list" style={styles.grid}>
        {numbers.map((n) => {
          const locked = n > freeUpTo;
          const active = n === current;
          return (
            <View key={n} role="listitem" style={{ width: `${100 / columns}%`, padding: 3 }}>
              <Pressable
                role="button"
                aria-label={`Episode ${n}${locked ? ', locked' : ''}${active ? ', playing' : ''}`}
                aria-current={active || undefined}
                onPress={() => onSelect(n)}
                style={({ pressed }) => [
                  styles.cell,
                  active ? styles.cellActive : locked ? styles.cellLocked : null,
                  { opacity: pressed ? 0.8 : 1 },
                ]}>
                <Text style={[Type.bodyStrong, { color: active ? Colors.dark.onAccent : locked ? Colors.dark.textTertiary : Colors.dark.text }]}>{n}</Text>
                {locked ? <Lock size={11} color={Colors.dark.textTertiary} style={styles.lock} aria-hidden /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: {
    minHeight: Layout.minTouchTarget,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.surfaceRaised,
  },
  cellActive: { backgroundColor: Colors.dark.accent },
  cellLocked: { backgroundColor: Colors.dark.background },
  lock: { position: 'absolute', top: 5, right: 5 },
});
