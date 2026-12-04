import { Stack } from 'expo-router';
import type { Ref } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { BackButton } from '@/components/BackButton';
import { DELETE_ACCOUNT_COPY, DELETE_ACCOUNT_LAYOUT } from '@/constants/delete-account';
import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import {
  ConfirmField,
  DeleteButtons,
  RemovesList,
  VipNote,
  WarningBadge,
} from '@/features/delete-account/DeleteAccountFields';
import { useDeleteAccount } from '@/features/delete-account/use-delete-account';
import { useErrorColor } from '@/features/edit-profile/EditProfileFields';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { GuestSignInCard } from '@/features/profile/GuestSignInCard';
import { useAnnounceOnIos } from '@/hooks/use-announce-on-ios';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useTheme } from '@/hooks/use-theme';

/**
 * Wireframe 6.5 Delete account (phone): ‹ · "Delete account", the warning, what is removed, the VIP
 * note, "Type DELETE to confirm", and "Delete my account" + "Cancel" pinned at the bottom, above the
 * keyboard (6.5-N). Desktop (6.5-M): the shared top bar, `Home › Profile › Settings › Delete account`,
 * a 32 px title, a 480 px column and the buttons at its end.
 */
export function DeleteAccountScreen() {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const insets = useSafeAreaInsets();
  const { isWide, contentWidth } = useLayoutMetrics();
  const {
    access,
    value,
    confirmed,
    confirmError,
    deleting,
    deleteError,
    expired,
    headingRef,
    inputRef,
    buttonRef,
    setSignInNode,
    setSignInAgainNode,
    setValue,
    submit,
    cancel,
    back,
    goHome,
    goProfile,
    goSettings,
    signIn,
    signInAgain,
  } = useDeleteAccount();
  useAnnounceOnIos(deleteError);

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={DELETE_ACCOUNT_COPY.screenTitle} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  const column = { width: contentWidth, paddingHorizontal: gutter };
  const inner = isWide ? styles.wideInner : styles.phoneInner;
  const showForm = access === 'hasAccount';
  const titleRef = headingRef as Ref<Text>;

  // The page's h1: "Delete your account?" with the form; the screen name otherwise (6.5-N).
  const formTitle = (
    <Text
      ref={titleRef}
      role="heading"
      aria-level={1}
      tabIndex={-1}
      style={[styles.title, isWide ? styles.wideTitle : styles.formTitle, { color: theme.text }]}>
      {DELETE_ACCOUNT_COPY.title}
    </Text>
  );
  const nameTitle = (
    <Text
      ref={showForm ? undefined : titleRef}
      role={showForm ? undefined : 'heading'}
      aria-level={showForm ? undefined : 1}
      tabIndex={showForm ? undefined : -1}
      numberOfLines={1}
      style={[styles.title, isWide ? styles.wideTitle : styles.phoneHeaderTitle, { color: theme.text }]}>
      {DELETE_ACCOUNT_COPY.screenTitle}
    </Text>
  );

  const buttons = (
    <DeleteButtons
      confirmed={confirmed}
      deleting={deleting}
      onDelete={submit}
      onCancel={cancel}
      buttonRef={buttonRef}
    />
  );

  let body;
  if (access === 'restoring') {
    body = (
      <View testID="delete-account-restoring" style={styles.restoring}>
        <ActivityIndicator color={theme.text} aria-label={DELETE_ACCOUNT_COPY.screenTitle} />
      </View>
    );
  } else if (access === 'noAccount') {
    body = (
      <GuestSignInCard
        testID="delete-account-guest-card"
        title={DELETE_ACCOUNT_COPY.guestTitle}
        body={DELETE_ACCOUNT_COPY.guestBody}
        onSignIn={signIn}
        buttonRef={setSignInNode}
      />
    );
  } else {
    body = (
      <View testID="delete-account-form" aria-busy={deleting} style={styles.form}>
        {/* Always mounted, so a failure is read when it appears (6.5-K). */}
        <View aria-live="polite" accessibilityLiveRegion="polite">
          {deleteError ? (
            <View testID="delete-account-error" style={styles.errorBox}>
              <Text style={[styles.message, { color: errorColor }]}>{deleteError}</Text>
              {expired ? (
                <View ref={setSignInAgainNode} style={styles.signInAgain}>
                  <OnboardingButton
                    label={DELETE_ACCOUNT_COPY.signInAgain}
                    variant="secondary"
                    onPress={signInAgain}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
        <WarningBadge alignStart={isWide} />
        {isWide ? null : formTitle}
        <RemovesList />
        <VipNote />
        <ConfirmField
          value={value}
          error={confirmError}
          editable={!deleting}
          onChangeText={setValue}
          onSubmit={submit}
          inputRef={inputRef}
        />
        {isWide ? <View style={styles.wideButtons}>{buttons}</View> : null}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* iOS swipe-back is off while deleting (6.5-H, T). */}
      <Stack.Screen options={{ gestureEnabled: !deleting }} />
      {isWide ? (
        <>
          <AppTopNav active="profile" topInset={insets.top} />
          <View style={column}>
            <View testID="delete-account-header" style={[styles.wideHeader, inner]}>
              <Breadcrumb
                current={DELETE_ACCOUNT_COPY.screenTitle}
                onHome={goHome}
                trail={[
                  { label: DELETE_ACCOUNT_COPY.profile, onPress: goProfile },
                  { label: DELETE_ACCOUNT_COPY.settings, onPress: goSettings },
                ]}
              />
              {showForm ? formTitle : nameTitle}
            </View>
          </View>
        </>
      ) : (
        <View
          testID="delete-account-header"
          style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <View style={[styles.phoneHeaderRow, { paddingHorizontal: Spacing.two }]}>
            <View style={styles.phoneTitleBox} pointerEvents="box-none">
              {nameTitle}
            </View>
            <BackButton label={DELETE_ACCOUNT_COPY.back} onPress={back} />
          </View>
        </View>
      )}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          testID="delete-account-scroll"
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            column,
            { paddingBottom: isWide || !showForm ? insets.bottom + Spacing.five : Spacing.four },
          ]}>
          <View testID="delete-account-column" style={inner}>
            {body}
          </View>
        </ScrollView>
        {/* Phones: pinned under the form and above the keyboard (6.5-N). */}
        {!isWide && showForm ? (
          <View
            testID="delete-account-bottom-bar"
            style={[
              styles.bottomBar,
              {
                width: contentWidth,
                paddingHorizontal: gutter,
                paddingBottom: insets.bottom + Spacing.two,
                backgroundColor: theme.background,
              },
            ]}>
            {buttons}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
  },
  flex: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    alignSelf: 'center',
  },
  phoneHeaderRow: {
    minHeight: DELETE_ACCOUNT_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneTitleBox: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 72,
  },
  title: {
    fontFamily: Fonts.sans,
    fontWeight: '800',
  },
  phoneHeaderTitle: {
    fontSize: DELETE_ACCOUNT_LAYOUT.phoneHeaderFontSize,
    textAlign: 'center',
  },
  formTitle: {
    fontSize: DELETE_ACCOUNT_LAYOUT.titleFontSize,
    textAlign: 'center',
  },
  wideTitle: {
    fontSize: DELETE_ACCOUNT_LAYOUT.wideTitleFontSize,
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
    maxWidth: DELETE_ACCOUNT_LAYOUT.wideMaxWidth,
  },
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  scrollContent: {
    alignSelf: 'center',
    paddingTop: Spacing.three,
  },
  form: {
    gap: Spacing.four,
  },
  restoring: {
    paddingTop: Spacing.five,
    alignItems: 'center',
  },
  errorBox: {
    gap: Spacing.three,
  },
  signInAgain: {
    alignSelf: 'stretch',
  },
  message: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
  wideButtons: {
    paddingTop: Spacing.two,
  },
  bottomBar: {
    paddingTop: Spacing.three,
  },
});
