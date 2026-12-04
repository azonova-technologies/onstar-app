import { Stack } from 'expo-router';
import type { Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppTopNav } from '@/components/AppTopNav';
import { BackButton } from '@/components/BackButton';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { EDIT_PROFILE_COPY, EDIT_PROFILE_LAYOUT, EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from '@/constants/edit-profile';
import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { DiscardDialog, PhotoSheet } from '@/features/edit-profile/EditProfileDialogs';
import {
  FormSkeleton,
  MobileNumberBox,
  PhotoPicker,
  TextField,
  useErrorColor,
} from '@/features/edit-profile/EditProfileFields';
import { useEditProfile } from '@/features/edit-profile/use-edit-profile';
import { Breadcrumb } from '@/features/genre/Breadcrumb';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { GuestSignInCard } from '@/features/profile/GuestSignInCard';
import { useAnnounceOnIos } from '@/hooks/use-announce-on-ios';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

const IS_WEB = Platform.OS === 'web';

/**
 * Wireframe 6.3 Edit profile (phone): ‹ · "Edit profile" (centred) · Save, the photo with Change
 * photo, Name, Email and a read-only Mobile number. Desktop (6.3-O): the shared top bar,
 * `Home › Profile › Edit profile`, a 32 px title, a 480 px form and Save at its end.
 */
export function EditProfileScreen() {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { isWide, contentWidth } = useLayoutMetrics();
  const {
    access,
    loading,
    loadFailed,
    draft,
    errors,
    canSave,
    saving,
    saveError,
    toast,
    dialog,
    dirty,
    back,
    blur,
    canRemovePhoto,
    changePhoto,
    changePhotoRef,
    chooseFromLibrary,
    closeDialog,
    discard,
    goHome,
    goProfile,
    headingRef,
    initials,
    mobileSoon,
    openSettings,
    photoNotice,
    photoUrl,
    picking,
    removePhoto,
    retry,
    saveRef,
    setEmail,
    setName,
    signIn,
    signInRef,
    submit,
    takePhoto,
  } = useEditProfile();
  useAnnounceOnIos(saveError);

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={EDIT_PROFILE_COPY.title} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  const column = { width: contentWidth, paddingHorizontal: gutter };
  const inner = isWide ? styles.wideInner : styles.phoneInner;
  const presentation = isWide ? 'dialog' : 'sheet';
  const showSave = access === 'signedIn';
  const busy = saving || picking;

  const title = (
    <Text
      ref={headingRef as Ref<Text>}
      role="heading"
      aria-level={1}
      tabIndex={-1}
      numberOfLines={1}
      style={[styles.title, isWide ? styles.wideTitle : styles.phoneTitle, { color: theme.text }]}>
      {EDIT_PROFILE_COPY.title}
    </Text>
  );

  // Phone header Save (wireframe): text, bold, at the right; dimmed while it can't be pressed.
  const headerSave = showSave ? (
    <Pressable
      ref={saveRef}
      testID="edit-profile-save"
      role="button"
      aria-label={EDIT_PROFILE_COPY.save}
      aria-disabled={!canSave}
      aria-busy={saving}
      disabled={!canSave}
      onPress={submit}
      style={(pressState: PressableInteractionState) => [
        styles.headerSave,
        { opacity: canSave ? pressableOpacity(pressState) : saving ? 1 : 0.4 },
      ]}>
      {saving ? (
        <ActivityIndicator testID="edit-profile-saving" color={theme.text} aria-label={EDIT_PROFILE_COPY.saving} />
      ) : (
        <Text aria-hidden style={[styles.headerSaveLabel, { color: theme.text }]}>
          {EDIT_PROFILE_COPY.save}
        </Text>
      )}
    </Pressable>
  ) : null;

  let body;
  if (access === 'restoring' || loading) {
    body = <FormSkeleton />;
  } else if (access === 'guest') {
    body = (
      <GuestSignInCard
        testID="edit-profile-guest-card"
        title={EDIT_PROFILE_COPY.guestTitle}
        body={EDIT_PROFILE_COPY.guestBody}
        onSignIn={signIn}
        buttonRef={(node) => {
          signInRef.current = node;
        }}
      />
    );
  } else if (loadFailed || !draft) {
    body = (
      <View testID="edit-profile-load-error" style={styles.loadError}>
        <Text style={[styles.message, { color: theme.text }]}>{EDIT_PROFILE_COPY.loadFailed}</Text>
        <OnboardingButton label={EDIT_PROFILE_COPY.retry} variant="secondary" onPress={retry} />
      </View>
    );
  } else {
    body = (
      <View testID="edit-profile-form" style={styles.form}>
        <PhotoPicker
          photoUrl={photoUrl}
          initials={initials}
          busy={picking}
          disabled={busy}
          showRemove={IS_WEB && canRemovePhoto}
          notice={photoNotice}
          onChange={changePhoto}
          onRemove={removePhoto}
          onOpenSettings={openSettings}
          changeRef={changePhotoRef}
        />
        {/* Always mounted so a save failure is read when it appears. */}
        <View aria-live="polite" accessibilityLiveRegion="polite">
          {saveError ? (
            <Text testID="edit-profile-save-error" style={[styles.message, { color: errorColor }]}>
              {saveError}
            </Text>
          ) : null}
        </View>
        <TextField
          id="name"
          label={EDIT_PROFILE_COPY.name}
          value={draft.name}
          error={errors.name}
          editable={!saving}
          onChangeText={setName}
          onBlur={() => blur('name')}
          onSubmit={submit}
          inputProps={{
            autoComplete: 'name',
            textContentType: 'name',
            autoCapitalize: 'words',
            returnKeyType: 'done',
            // Room to type past 50, so the "too long" message can show instead of a silent stop.
            maxLength: NAME_MAX_LENGTH + 20,
          }}
        />
        <TextField
          id="email"
          label={EDIT_PROFILE_COPY.email}
          value={draft.email}
          error={errors.email}
          help={EDIT_PROFILE_COPY.emailHelp}
          placeholder={EDIT_PROFILE_COPY.emailPlaceholder}
          editable={!saving}
          onChangeText={setEmail}
          onBlur={() => blur('email')}
          onSubmit={submit}
          inputProps={{
            autoComplete: 'email',
            textContentType: 'emailAddress',
            keyboardType: 'email-address',
            inputMode: 'email',
            autoCapitalize: 'none',
            autoCorrect: false,
            returnKeyType: 'done',
            maxLength: EMAIL_MAX_LENGTH + 20,
          }}
        />
        <MobileNumberBox onPress={mobileSoon} />
        {isWide ? (
          <View style={styles.wideSave}>
            <OnboardingButton
              buttonRef={saveRef}
              label={saving ? EDIT_PROFILE_COPY.saving : EDIT_PROFILE_COPY.save}
              variant="primary"
              onPress={submit}
              disabled={!canSave}
              busy={saving}
            />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* iOS swipe-back would skip "Discard changes?": off while there are unsaved edits. */}
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      {isWide ? (
        <>
          <AppTopNav active="profile" topInset={insets.top} />
          <View style={column}>
            <View testID="edit-profile-header" style={[styles.wideHeader, inner]}>
              <Breadcrumb
                current={EDIT_PROFILE_COPY.title}
                onHome={goHome}
                trail={[{ label: EDIT_PROFILE_COPY.profile, onPress: goProfile }]}
              />
              {title}
            </View>
          </View>
        </>
      ) : (
        <View testID="edit-profile-header" style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <View style={[styles.phoneHeaderRow, { paddingHorizontal: Spacing.two }]}>
            {/* The title sits in the middle of the row whatever the widths of Back and Save. */}
            <View style={styles.phoneTitleBox} pointerEvents="box-none">
              {title}
            </View>
            <BackButton label={EDIT_PROFILE_COPY.back} onPress={back} />
            {headerSave}
          </View>
        </View>
      )}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          testID="edit-profile-scroll"
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, column, { paddingBottom: insets.bottom + Spacing.five }]}>
          <View testID="edit-profile-column" style={inner}>
            {body}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <PhotoSheet
        visible={dialog === 'photo'}
        presentation={presentation}
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={closeDialog}
        returnFocusRef={changePhotoRef}
        canRemove={canRemovePhoto}
        onTakePhoto={takePhoto}
        onChooseFromLibrary={chooseFromLibrary}
        onRemove={removePhoto}
      />
      <DiscardDialog
        visible={dialog === 'discard'}
        presentation={presentation}
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={closeDialog}
        onDiscard={discard}
      />

      <ComingSoonToast toast={toast} announce={dialog === null} bottomInset={insets.bottom} />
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
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    alignSelf: 'center',
  },
  phoneHeaderRow: {
    minHeight: EDIT_PROFILE_LAYOUT.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  phoneTitle: {
    fontSize: EDIT_PROFILE_LAYOUT.titleFontSize,
    textAlign: 'center',
  },
  wideTitle: {
    fontSize: EDIT_PROFILE_LAYOUT.wideTitleFontSize,
  },
  wideHeader: {
    gap: Spacing.three,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  headerSave: {
    minHeight: EDIT_PROFILE_LAYOUT.minTouchTarget,
    minWidth: EDIT_PROFILE_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveLabel: {
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.saveFontSize,
    fontWeight: '700',
  },
  phoneInner: {
    width: '100%',
  },
  wideInner: {
    width: '100%',
    maxWidth: EDIT_PROFILE_LAYOUT.wideMaxWidth,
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
  wideSave: {
    paddingTop: Spacing.two,
  },
  loadError: {
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  message: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
});
