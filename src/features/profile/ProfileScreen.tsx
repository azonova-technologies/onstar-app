import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComingSoonToast } from '@/components/ComingSoonToast';
import { SlidersIcon } from '@/components/icons/SlidersIcon';
import { HOME_LAYOUT } from '@/constants/home';
import { PROFILE_COPY, PROFILE_LAYOUT, PROFILE_ROWS } from '@/constants/profile-screen';
import { Fonts, Spacing } from '@/constants/theme';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { GuestSignInCard } from '@/features/profile/GuestSignInCard';
import { ProfileIdentity } from '@/features/profile/ProfileIdentity';
import { ProfileRow } from '@/features/profile/ProfileRow';
import { useProfile } from '@/features/profile/use-profile';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

/**
 * Wireframe 6.1 Profile (phone): "Profile" · bell · settings, the photo / name / email / Edit block
 * (or the guest Sign in card), then six rows. Desktop (6.1-H, proposed): under the shared top bar
 * (drawn by the tabs layout, with the avatar as current), `Home › Profile`, a 32 px title with
 * the bell and settings on the right, and a 720 px column.
 */
export function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const { identity, language, toast, register, openRow, openSettings, openEdit, signIn, rememberBell, goHome } =
    useProfile();

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={PROFILE_COPY.loading} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  // Phones: rows run the full width (wireframe hairlines). Desktop: ≤ 720 px, left-aligned in the column (as 5.2-K).
  const column = { width: contentWidth, paddingHorizontal: isWide ? gutter : 0 };
  const padding = isWide ? PROFILE_LAYOUT.widePaddingHorizontal : gutter;

  const title = (
    <Text
      role="heading"
      aria-level={1}
      numberOfLines={1}
      style={[styles.title, { color: theme.text, fontSize: isWide ? PROFILE_LAYOUT.wideTitleFontSize : PROFILE_LAYOUT.titleFontSize }]}>
      {PROFILE_COPY.title}
    </Text>
  );

  const actions = (
    <View style={styles.actions}>
      <NotificationBell buttonRef={(node) => register('bell', node)} onOpen={rememberBell} />
      <Pressable
        ref={(node) => register('settings', node)}
        testID="profile-settings"
        role="button"
        aria-label={PROFILE_COPY.settings}
        onPress={openSettings}
        style={(state: PressableInteractionState) => [styles.iconButton, { opacity: pressableOpacity(state) }]}>
        <SlidersIcon color={theme.text} size={PROFILE_LAYOUT.iconSize} />
      </Pressable>
    </View>
  );

  const renderIdentity = () => {
    if (identity.kind === 'restoring') {
      return (
        <View style={styles.restoring}>
          <ActivityIndicator aria-label={PROFILE_COPY.loading} color={theme.text} />
        </View>
      );
    }
    if (identity.kind === 'guest') {
      return <GuestSignInCard onSignIn={signIn} buttonRef={(node) => register('signIn', node)} />;
    }
    return <ProfileIdentity identity={identity} onEdit={openEdit} editRef={(node) => register('edit', node)} />;
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <ScrollView
        testID="profile-scroll"
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Spacing.five }]}>
        <View style={column}>
          <View testID="profile-inner" style={isWide ? styles.wideInner : null}>
            {isWide ? (
              <View testID="profile-header" style={styles.wideHeader}>
                <Breadcrumb current={PROFILE_COPY.title} onHome={goHome} />
                <View style={styles.headerRow}>
                  {title}
                  {actions}
                </View>
              </View>
            ) : (
              <View testID="profile-header" style={{ paddingTop: insets.top }}>
                <View style={[styles.headerRow, styles.phoneHeaderRow, { paddingLeft: gutter }]}>
                  {title}
                  {actions}
                </View>
              </View>
            )}

            <View testID="profile-identity-area" style={[styles.identityArea, { paddingHorizontal: padding }]}>
              {renderIdentity()}
            </View>

            <View testID="profile-rows">
              {PROFILE_ROWS.map((row) => (
                <ProfileRow
                  key={row.id}
                  row={row}
                  value={row.id === 'language' ? language : null}
                  padding={padding}
                  onPress={openRow}
                  rowRef={register}
                />
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* "Wallet feature is coming soon", "Link copied"…; the live region is always mounted. */}
      <ComingSoonToast toast={toast} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    alignItems: 'center',
  },
  wideInner: {
    width: '100%',
    maxWidth: PROFILE_LAYOUT.wideMaxWidth,
  },
  wideHeader: {
    gap: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  phoneHeaderRow: {
    minHeight: PROFILE_LAYOUT.headerHeight,
    paddingRight: Spacing.one,
  },
  title: {
    flexShrink: 1,
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: PROFILE_LAYOUT.minTouchTarget,
    height: PROFILE_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityArea: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  restoring: {
    minHeight: PROFILE_LAYOUT.avatarSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
