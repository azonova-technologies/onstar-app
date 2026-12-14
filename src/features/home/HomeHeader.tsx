import { Search } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { VipButton } from '@/components/ui/VipButton';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { Colors, Glass, Spacing } from '@/constants/theme';

type HomeHeaderProps = {
  onSearch: () => void;
  /** Safe-area top inset; the header sits over the hero, under the status bar. */
  topInset: number;
  /** Transparent over the hero; frosted once the page has scrolled past it. */
  solid: boolean;
};

/** Phone header: Wordmark + glass search / VIP. */
export function HomeHeader({ onSearch, topInset, solid }: HomeHeaderProps) {
  const chrome = (
    <View style={[styles.row, { paddingTop: topInset + Spacing.two }]}>
      <Wordmark size={22} />
      <View style={styles.actions}>
        <GlassIconButton label={APP_NAV_COPY.search} onPress={onSearch}>
          <Search size={20} color={Colors.dark.text} aria-hidden />
        </GlassIconButton>
        <VipButton />
      </View>
    </View>
  );

  return (
    <View testID="home-header" style={styles.header}>
      {solid ? (
        <GlassSurface intensity={Glass.blurSoft} style={styles.glass}>
          {chrome}
        </GlassSurface>
      ) : (
        chrome
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  glass: { borderRadius: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    paddingBottom: Spacing.one,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
