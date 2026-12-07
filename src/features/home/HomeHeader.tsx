import { Search } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { VipButton } from '@/components/ui/VipButton';
import { Wordmark } from '@/components/ui/Wordmark';
import { APP_NAV_COPY } from '@/constants/app-nav';
import { Colors, Layout, Spacing } from '@/constants/theme';

type HomeHeaderProps = {
  onSearch: () => void;
  /** Safe-area top inset; the header sits over the hero, under the status bar. */
  topInset: number;
  /** Transparent over the hero; solid once the page has scrolled past it. */
  solid: boolean;
};

/** Phone header: the OnStar logo on the left, then search and the VIP icon. */
export function HomeHeader({ onSearch, topInset, solid }: HomeHeaderProps) {
  return (
    <View
      testID="home-header"
      style={[
        styles.header,
        { paddingTop: topInset + Spacing.two },
        solid ? styles.solid : null,
      ]}>
      <Wordmark />
      <View style={styles.actions}>
        <Pressable role="button" aria-label={APP_NAV_COPY.search} onPress={onSearch} style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.7 : 1 }]}>
          <Search size={22} color={Colors.dark.text} aria-hidden />
        </Pressable>
        <VipButton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: Spacing.three, paddingRight: Spacing.two, paddingBottom: Spacing.one, backgroundColor: 'transparent', borderBottomWidth: 1, borderBottomColor: 'transparent' },
  solid: { backgroundColor: Colors.dark.background, borderBottomColor: Colors.dark.border },
  actions: { flexDirection: 'row', alignItems: 'center' },
  iconButton: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
