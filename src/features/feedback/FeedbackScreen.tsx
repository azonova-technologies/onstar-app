import { Stack } from 'expo-router';
import type { Ref } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { PanelBackLink } from '@/components/PanelBackLink';
import { ProfileSubpagePanel } from '@/components/ProfileSubpagePanel';
import { ComingSoonToast } from '@/components/ComingSoonToast';
import { FEEDBACK_COPY, FEEDBACK_LAYOUT } from '@/constants/feedback';
import { HOME_LAYOUT } from '@/constants/home';
import { Fonts, Spacing } from '@/constants/theme';
import { DiscardDialog } from '@/features/edit-profile/EditProfileDialogs';
import { useErrorColor } from '@/features/edit-profile/EditProfileFields';
import {
  ContactCheckbox,
  FeedbackHelper,
  MessageField,
  SendButton,
  TopicChips,
} from '@/features/feedback/FeedbackFields';
import { useFeedback } from '@/features/feedback/use-feedback';
import { GuestSignInCard } from '@/features/profile/GuestSignInCard';
import { useAnnounceOnIos } from '@/hooks/use-announce-on-ios';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Wireframe 6.4 Feedback (phone): ‹ · "Feedback" (centred), the form, and one outlined Give Feedback
 * button pinned at the bottom, above the keyboard (6.4-A). Desktop (6.4-O): the shared top bar,
 * `Home › Profile › Feedback`, a 32 px title, a 480 px form and the button at its end.
 */
export function FeedbackScreen() {
  const state = useFeedback();
  // Desktop: in a panel the size of Profile's; × and Esc go Home through the page's own handler.
  return (
    <ProfileSubpagePanel title={FEEDBACK_COPY.title} onClose={state.goHome}>
      <FeedbackPage state={state} />
    </ProfileSubpagePanel>
  );
}

/** Laid out inside the panel, so it sizes to it on desktop. */
function FeedbackPage({ state }: { state: ReturnType<typeof useFeedback> }) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { isWide, contentWidth } = useLayoutMetrics();
  const {
    access,
    draft,
    errors,
    count,
    contactEmail,
    ready,
    sending,
    sendError,
    dirty,
    toast,
    dialog,
    headingRef,
    signInRef,
    firstTopicRef,
    messageRef,
    sendRef,
    selectCategory,
    setMessage,
    blurMessage,
    toggleContact,
    submit,
    back,
    goProfile,
    closeDialog,
    discard,
    signIn,
  } = state;
  useAnnounceOnIos(sendError);

  if (contentWidth === null) {
    return (
      <View style={[styles.screen, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={FEEDBACK_COPY.title} color={theme.text} />
      </View>
    );
  }

  const gutter = isWide ? HOME_LAYOUT.wideGutter : HOME_LAYOUT.mobileGutter;
  const column = { width: contentWidth, paddingHorizontal: gutter };
  const inner = isWide ? styles.wideInner : styles.phoneInner;
  const presentation = isWide ? 'dialog' : 'sheet';
  const showForm = access === 'signedIn';

  const title = (
    <Text
      ref={headingRef as Ref<Text>}
      role="heading"
      aria-level={1}
      tabIndex={-1}
      numberOfLines={1}
      style={[styles.title, isWide ? styles.wideTitle : styles.phoneTitle, { color: theme.text }]}>
      {FEEDBACK_COPY.title}
    </Text>
  );

  const button = <SendButton ready={ready} sending={sending} onPress={submit} buttonRef={sendRef} />;

  let body;
  if (access === 'restoring') {
    body = (
      <View testID="feedback-restoring" style={styles.restoring}>
        <ActivityIndicator color={theme.text} aria-label={FEEDBACK_COPY.title} />
      </View>
    );
  } else if (access === 'guest') {
    body = (
      <GuestSignInCard
        testID="feedback-guest-card"
        title={FEEDBACK_COPY.guestTitle}
        body={FEEDBACK_COPY.guestBody}
        onSignIn={signIn}
        buttonRef={(node) => {
          signInRef.current = node;
        }}
      />
    );
  } else {
    body = (
      <View testID="feedback-form" aria-busy={sending} style={styles.form}>
        {/* Always mounted so a send failure is read when it appears (6.4-L). */}
        <View aria-live="polite" accessibilityLiveRegion="polite">
          {sendError ? (
            <Text testID="feedback-send-error" style={[styles.message, { color: errorColor }]}>
              {sendError}
            </Text>
          ) : null}
        </View>
        <TopicChips
          selected={draft.category}
          error={errors.category}
          disabled={sending}
          onSelect={selectCategory}
          firstChipRef={firstTopicRef}
        />
        <MessageField
          value={draft.message}
          count={count}
          error={errors.message}
          editable={!sending}
          onChangeText={setMessage}
          onBlur={blurMessage}
          inputRef={messageRef}
        />
        {contactEmail ? (
          <ContactCheckbox email={contactEmail} checked={draft.contactOk} disabled={sending} onToggle={toggleContact} />
        ) : null}
        <FeedbackHelper />
        {isWide ? <View style={styles.wideSend}>{button}</View> : null}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* iOS swipe-back would skip "Discard feedback?": off while something is entered (6.4-M). */}
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      {isWide ? (
        <>
          {/* Desktop: inside Profile's panel (the route adds it), under the top bar. */}
          <View style={column}>
            <View testID="feedback-header" style={[styles.wideHeader, inner]}>
              <PanelBackLink label={FEEDBACK_COPY.profile} onPress={goProfile} />
              {title}
            </View>
          </View>
        </>
      ) : (
        <View testID="feedback-header" style={[styles.phoneHeader, { width: contentWidth, paddingTop: insets.top }]}>
          <View style={[styles.phoneHeaderRow, { paddingHorizontal: Spacing.two }]}>
            <View style={styles.phoneTitleBox} pointerEvents="box-none">
              {title}
            </View>
            <BackButton label={FEEDBACK_COPY.back} onPress={back} />
          </View>
        </View>
      )}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          testID="feedback-scroll"
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            column,
            { paddingBottom: isWide || !showForm ? insets.bottom + Spacing.five : Spacing.four },
          ]}>
          <View testID="feedback-column" style={inner}>
            {body}
          </View>
        </ScrollView>
        {/* Phones: pinned under the form and above the keyboard (6.4-A). */}
        {!isWide && showForm ? (
          <View
            testID="feedback-bottom-bar"
            style={[
              styles.bottomBar,
              {
                width: contentWidth,
                paddingHorizontal: gutter,
                paddingBottom: insets.bottom + Spacing.three,
                backgroundColor: theme.background,
              },
            ]}>
            {button}
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <DiscardDialog
        visible={dialog === 'discard'}
        presentation={presentation}
        reducedMotion={reducedMotion}
        toast={toast}
        onClose={closeDialog}
        onDiscard={discard}
        title={FEEDBACK_COPY.discardTitle}
        body={FEEDBACK_COPY.discardBody}
        testID="feedback-discard"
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
    alignItems: 'center',
  },
  centered: {
    justifyContent: 'center',
  },
  phoneHeader: {
    alignSelf: 'center',
  },
  phoneHeaderRow: {
    minHeight: FEEDBACK_LAYOUT.headerHeight,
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
  phoneTitle: {
    fontSize: FEEDBACK_LAYOUT.titleFontSize,
    textAlign: 'center',
  },
  wideTitle: {
    fontSize: FEEDBACK_LAYOUT.wideTitleFontSize,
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
    maxWidth: FEEDBACK_LAYOUT.wideMaxWidth,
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
  wideSend: {
    paddingTop: Spacing.two,
  },
  bottomBar: {
    paddingTop: Spacing.three,
  },
  message: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
});
