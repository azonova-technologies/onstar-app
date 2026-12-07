import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { GenreChip } from '@/components/ui/Genre';
import { HomeVariant, type HomeVariantId } from '@/features/design-lab/HomeVariants';
import { Colors, Spacing, Type } from '@/constants/theme';

const VARIANTS: readonly { id: HomeVariantId; label: string }[] = [
  { id: 'A', label: 'A · Full-bleed hero' },
  { id: 'B', label: 'B · Chips + inset hero' },
  { id: 'C', label: 'C · Hero with rising rail' },
];

/** Dev-only review screen: the three Home layouts built from the real design-system components. */
export function DesignLabScreen() {
  const [variant, setVariant] = useState<HomeVariantId>('A');
  const { width, height } = useWindowDimensions();
  const phoneWidth = Math.min(width, 430);
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.bar} role="radiogroup" aria-label="Home variant">
        {VARIANTS.map((v) => (
          <GenreChip key={v.id} label={v.label} selected={v.id === variant} onPress={() => setVariant(v.id)} />
        ))}
      </View>
      <Text style={[Type.caption, styles.note]}>Design lab (development only). Sample titles are invented.</Text>
      <View style={[styles.phone, { width: phoneWidth, height: Math.max(560, height - 150) }]}>
        <HomeVariant id={variant} width={phoneWidth} />
      </View>
      <View style={styles.footerBtn}>
        <Button variant="secondary" label="Secondary button" onPress={() => {}} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.dark.background, alignItems: 'center' },
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, padding: Spacing.three, justifyContent: 'center' },
  note: { color: Colors.dark.textTertiary, paddingBottom: Spacing.two },
  phone: { overflow: 'hidden', borderWidth: 1, borderColor: Colors.dark.border, borderRadius: 24 },
  footerBtn: { display: 'none' },
});
