import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SEARCH_LAYOUT } from '@/constants/search';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SearchSectionProps = {
  title: string;
  /** Right-aligned control next to the title (Recent → Clear). */
  action?: ReactNode;
  children: ReactNode;
  testID?: string;
};

/** Level-2 heading + content, shared by Recent, Trending searches and Browse genres. */
export function SearchSection({ title, action, children, testID }: SearchSectionProps) {
  const theme = useTheme();
  return (
    <View testID={testID} style={styles.section}>
      <View style={styles.header}>
        <Text role="heading" aria-level={2} style={[styles.title, { color: theme.text }]}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  header: {
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: SEARCH_LAYOUT.sectionTitleFontSize,
    fontWeight: '700',
  },
});
