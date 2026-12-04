import type { Ref } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { BackButton } from '@/components/BackButton';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { HOME_LAYOUT } from '@/constants/home';
import { SETTINGS_COPY, SETTINGS_LAYOUT, TOGGLE_LABELS } from '@/constants/settings';
import { Fonts, Spacing } from '@/constants/theme';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { LogOutDialog, QualityPicker } from '@/features/settings/SettingsDialogs';
import { SettingsRow, SettingsSection, SettingsToggleRow } from '@/features/settings/SettingsRows';
import { useSettings } from '@/features/settings/use-settings';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { SettingsFocusTarget, ToggleSettingKey } from '@/types/settings';

/**
 * Wireframe 6.2 Settings (phone): ‹ · "Settings" (centred), then PLAYBACK, NOTIFICATIONS, LANGUAGE,
 * ABOUT and ACCOUNT, and the version. Desktop (6.2-O, proposed): the shared top bar,
 * `Home › Profile › Settings`, a 32 px title and a 720 px column.
 */
export function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { isWide, contentWidth } = useLayoutMetrics();
  const {
    values,
    account,
    toast,
    dialog,
    headingRef,
    register,
    qualityRowRef,
    logOutRowRef,
    toggle,
    back,
    goHome,
    goProfile,
    videoQualityValue,
    openQuality,
    pickQuality,
    closeDialog,
    appLanguage,
    contentLanguages,
    openContentLanguages,
    openLegal,
    openLogOut,
    confirmLogOut,
    loggingOut,
    logOutError,
    openDeleteAccount,
    signIn,
    version,
  } = useSettings();

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={SETTINGS_COPY.title} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  // Phones: rows run the full width (wireframe hairlines). Desktop: ≤ 720 px, left-aligned (as 5.2-K / 6.1-H).
  const column = { width: contentWidth, paddingHorizontal: isWide ? gutter : 0 };
  const inner = isWide ? styles.wideInner : styles.phoneInner;
  const padding = isWide ? SETTINGS_LAYOUT.widePaddingHorizontal : gutter;
  const presentation = isWide ? 'dialog' : 'sheet';
  const rowRef = (target: SettingsFocusTarget) => (node: View | null) => register(target, node);

  const toggleRow = (key: ToggleSettingKey) => (
    <SettingsToggleRow
      testID={`settings-${key}`}
      label={TOGGLE_LABELS[key]}
      checked={values[key]}
      padding={padding}
      onToggle={() => toggle(key)}
    />
  );

  const title = (
    <Text
      ref={headingRef as Ref<Text>}
      role="heading"
      aria-level={1}
      tabIndex={-1}
      numberOfLines={1}
      style={[styles.title, isWide ? styles.wideTitle : styles.phoneTitle, { color: theme.text }]}>
      {SETTINGS_COPY.title}
    </Text>
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {isWide ? (
        <>
          <AppTopNav active="profile" topInset={insets.top} />
          <View style={column}>
            <View testID="settings-header" style={[styles.wideHeader, inner]}>
              <Breadcrumb
                current={SETTINGS_COPY.title}
                onHome={goHome}
                trail={[{ label: SETTINGS_COPY.profile, onPress: goProfile }]}
              />
              {title}
            </View>
          </View>
        </>
      ) : (
        <View testID="settings-header" style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <View style={[styles.phoneHeaderRow, { paddingHorizontal: Spacing.two }]}>
            {/* The title sits in the middle of the row whatever the width of Back. */}
            <View style={styles.phoneTitleBox} pointerEvents="box-none">
              {title}
            </View>
            <BackButton label={SETTINGS_COPY.back} onPress={back} />
          </View>
        </View>
      )}

      <ScrollView
        testID="settings-scroll"
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, column, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View testID="settings-column" style={inner}>
          <SettingsSection testID="settings-playback" title={SETTINGS_COPY.sections.playback} padding={padding}>
            {toggleRow('autoplayNext')}
            <SettingsRow
              testID="settings-videoQuality"
              label={SETTINGS_COPY.videoQuality}
              value={videoQualityValue}
              role="button"
              padding={padding}
              onPress={openQuality}
              rowRef={rowRef('videoQuality')}
            />
            {toggleRow('dataSaver')}
          </SettingsSection>

          <SettingsSection
            testID="settings-notifications"
            title={SETTINGS_COPY.sections.notifications}
            padding={padding}>
            {toggleRow('notifyNewEpisodes')}
            {toggleRow('notifyRewards')}
          </SettingsSection>

          <SettingsSection testID="settings-language" title={SETTINGS_COPY.sections.language} padding={padding}>
            <SettingsRow
              testID="settings-appLanguage"
              label={SETTINGS_COPY.appLanguage}
              value={SETTINGS_COPY.appLanguageValue}
              role="button"
              padding={padding}
              onPress={appLanguage}
            />
            <SettingsRow
              testID="settings-contentLanguages"
              label={SETTINGS_COPY.contentLanguages}
              value={contentLanguages}
              role="link"
              padding={padding}
              onPress={openContentLanguages}
              rowRef={rowRef('contentLanguages')}
            />
          </SettingsSection>

          <SettingsSection testID="settings-about" title={SETTINGS_COPY.sections.about} padding={padding}>
            <SettingsRow
              testID="settings-legal"
              label={SETTINGS_COPY.legal}
              accessibleName={SETTINGS_COPY.legalLabel}
              role="link"
              padding={padding}
              onPress={openLegal}
              rowRef={rowRef('legal')}
            />
          </SettingsSection>

          <SettingsSection testID="settings-account" title={SETTINGS_COPY.sections.account} padding={padding}>
            {account === 'signedIn' ? (
              <SettingsRow
                testID="settings-logOut"
                label={SETTINGS_COPY.logOut}
                role="button"
                chevron={false}
                padding={padding}
                onPress={openLogOut}
                rowRef={rowRef('logOut')}
              />
            ) : (
              // Guests (and no session): logging out would lose the anonymous account (6.2-J).
              <SettingsRow
                testID="settings-signIn"
                label={SETTINGS_COPY.signIn}
                role="link"
                padding={padding}
                onPress={signIn}
                rowRef={rowRef('signIn')}
              />
            )}
            {/* Guests have an account too, and must be able to delete it. */}
            {account !== 'none' ? (
              <SettingsRow
                testID="settings-deleteAccount"
                label={SETTINGS_COPY.deleteAccount}
                role="link"
                chevron={false}
                danger
                padding={padding}
                onPress={openDeleteAccount}
                rowRef={rowRef('deleteAccount')}
              />
            ) : null}
          </SettingsSection>

          <Text testID="settings-version" style={[styles.version, { color: theme.textSecondary }]}>
            {version}
          </Text>
        </View>
      </ScrollView>

      <QualityPicker
        visible={dialog === 'quality'}
        presentation={presentation}
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={closeDialog}
        returnFocusRef={qualityRowRef}
        selected={values.videoQuality}
        onPick={pickQuality}
      />
      <LogOutDialog
        visible={dialog === 'logOut'}
        presentation={presentation}
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={closeDialog}
        returnFocusRef={logOutRowRef}
        busy={loggingOut}
        errorMessage={logOutError}
        onConfirm={confirmLogOut}
      />

      {/* Announcements and "coming soon"; always mounted. A dialog draws its own copy while open. */}
      <ComingSoonToast toast={toast} announce={dialog === null} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    alignSelf: 'center',
  },
  phoneHeaderRow: {
    minHeight: SETTINGS_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneTitleBox: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 64,
  },
  title: {
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  phoneTitle: {
    fontSize: SETTINGS_LAYOUT.titleFontSize,
    textAlign: 'center',
  },
  wideTitle: {
    fontSize: SETTINGS_LAYOUT.wideTitleFontSize,
  },
  wideHeader: {
    gap: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  phoneInner: {
    width: '100%',
  },
  wideInner: {
    width: '100%',
    maxWidth: SETTINGS_LAYOUT.wideMaxWidth,
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  scrollContent: {
    alignSelf: 'center',
  },
  version: {
    fontFamily: Fonts.sans,
    fontSize: SETTINGS_LAYOUT.versionFontSize,
    textAlign: 'center',
    paddingTop: Spacing.four,
  },
});
