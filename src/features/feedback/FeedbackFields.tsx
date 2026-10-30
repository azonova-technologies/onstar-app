import { useEffect, type Ref, type RefObject } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FEEDBACK_CATEGORIES, FEEDBACK_COPY, FEEDBACK_LAYOUT, FEEDBACK_MESSAGE_INPUT_MAX, FEEDBACK_MESSAGE_MAX } from '@/constants/feedback';
import { ONBOARDING_INTERACTION, ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { TASTE_PICKER_LAYOUT } from '@/constants/taste-picker';
import { Fonts, Spacing } from '@/constants/theme';
import { useErrorColor } from '@/features/edit-profile/EditProfileFields';
import { TasteChip } from '@/features/taste-picker/TasteChip';
import { useTheme } from '@/hooks/use-theme';
import type { FeedbackCategory } from '@/types/feedback';
import type { PressableInteractionState } from '@/types/onboarding';
import type { WebKeyboardProps } from '@/types/taste-picker';

const IS_WEB = Platform.OS === 'web';
/** Give Feedback before it can be sent (6.4-P). */
const DIMMED_OPACITY = 0.4;

/** On the web: `aria-describedby` / `aria-invalid`; on phones the same text is the control's hint. */
function describe(ids: (string | null)[], texts: (string | null)[], invalid: boolean): object {
  const describedBy = ids.filter(Boolean).join(' ');
  return IS_WEB
    ? { 'aria-describedby': describedBy || undefined, 'aria-invalid': invalid ? true : undefined }
    : { accessibilityHint: texts.filter(Boolean).join(' ') || undefined };
}

type TopicChipsProps = {
  selected: FeedbackCategory | null;
  error: string | null;
  disabled: boolean;
  onSelect: (category: FeedbackCategory) => void;
  firstChipRef: Ref<View>;
};

/** Topic (6.4-C): single-choice chips in the Taste picker style, a radio group named "Topic". */
export function TopicChips({ selected, error, disabled, onSelect, firstChipRef }: TopicChipsProps) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const errorId = 'feedback-topic-error';
  return (
    <View style={styles.field}>
      <Text aria-hidden style={[styles.label, { color: theme.text }]}>
        {FEEDBACK_COPY.topic}
      </Text>
      <View
        testID="feedback-topics"
        role="radiogroup"
        aria-label={FEEDBACK_COPY.topic}
        {...describe([error ? errorId : null], [error], Boolean(error))}
        style={styles.chips}>
        {FEEDBACK_CATEGORIES.map((option, index) => (
          <TasteChip
            key={option.id}
            testID={`feedback-topic-${option.id}`}
            role="radio"
            label={option.label}
            selected={selected === option.id}
            disabled={disabled}
            onToggle={() => onSelect(option.id)}
            chipRef={index === 0 ? firstChipRef : undefined}
          />
        ))}
      </View>
      {error ? (
        <Text testID={errorId} nativeID={errorId} style={[styles.help, { color: errorColor }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type MessageFieldProps = {
  value: string;
  count: number;
  error: string | null;
  editable: boolean;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  inputRef: Ref<TextInput>;
};

/**
 * Message (6.4-E): a multiline field (a real `<textarea>` on the web) named "Message", about six
 * lines tall. Enter adds a line; it never sends (6.4-O). The live counter is linked to it, not
 * announced on every key.
 */
export function MessageField({ value, count, error, editable, onChangeText, onBlur, inputRef }: MessageFieldProps) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const errorId = 'feedback-message-error';
  const counterId = 'feedback-message-counter';
  const helperId = 'feedback-helper';
  const over = count > FEEDBACK_MESSAGE_MAX;
  return (
    <View style={styles.field}>
      <Text aria-hidden style={[styles.label, { color: theme.text }]}>
        {FEEDBACK_COPY.message}
      </Text>
      <TextInput
        ref={inputRef}
        testID="feedback-message"
        aria-label={FEEDBACK_COPY.message}
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        placeholder={FEEDBACK_COPY.messagePlaceholder}
        placeholderTextColor={theme.textSecondary}
        editable={editable}
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
        maxLength={FEEDBACK_MESSAGE_INPUT_MAX}
        {...describe(
          [error ? errorId : null, counterId, helperId],
          [error, FEEDBACK_COPY.counterLabel(count), FEEDBACK_COPY.helper],
          Boolean(error),
        )}
        style={[
          styles.input,
          styles.message,
          { color: theme.text, borderColor: error ? errorColor : theme.text, backgroundColor: theme.background },
        ]}
      />
      <View style={styles.underMessage}>
        <View style={styles.flex}>
          {error ? (
            <Text testID={errorId} nativeID={errorId} style={[styles.help, { color: errorColor }]}>
              {error}
            </Text>
          ) : null}
        </View>
        <Text
          testID={counterId}
          nativeID={counterId}
          aria-label={FEEDBACK_COPY.counterLabel(count)}
          style={[styles.help, styles.counter, { color: over ? errorColor : theme.textSecondary }]}>
          {FEEDBACK_COPY.counter(count)}
        </Text>
      </View>
    </View>
  );
}

type ContactCheckboxProps = {
  email: string;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
};

/** "You can email me about this" (6.4-F) with the address under it; a checkbox role, whole row pressable. */
export function ContactCheckbox({ email, checked, disabled, onToggle }: ContactCheckboxProps) {
  const theme = useTheme();
  // react-native-web presses on Enter for every role but on Space only for buttons (as TasteChip, 1.5).
  const webKeyboardProps: WebKeyboardProps = IS_WEB
    ? {
        onKeyDown: (event) => {
          if (event.key !== ' ' || disabled) return;
          event.preventDefault();
          onToggle();
        },
      }
    : {};
  return (
    <Pressable
      {...webKeyboardProps}
      testID="feedback-contact"
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={FEEDBACK_COPY.contactLabel(email)}
      disabled={disabled}
      onPress={onToggle}
      style={(state: PressableInteractionState) => [
        styles.checkboxRow,
        { opacity: disabled ? ONBOARDING_INTERACTION.disabledOpacity : state.pressed ? ONBOARDING_INTERACTION.pressedOpacity : 1 },
      ]}>
      <View
        aria-hidden
        testID="feedback-contact-box"
        style={[styles.box, { borderColor: theme.text, backgroundColor: checked ? theme.text : 'transparent' }]}>
        {checked ? <View style={[styles.tick, { borderColor: theme.background }]} /> : null}
      </View>
      <View aria-hidden style={styles.flex}>
        <Text style={[styles.checkboxLabel, { color: theme.text }]}>{FEEDBACK_COPY.contact}</Text>
        <Text testID="feedback-contact-email" numberOfLines={1} style={[styles.help, { color: theme.textSecondary }]}>
          {email}
        </Text>
      </View>
    </Pressable>
  );
}

/** "We'll include your app version and device type." (6.4-G) */
export function FeedbackHelper() {
  const theme = useTheme();
  return (
    <Text testID="feedback-helper" nativeID="feedback-helper" style={[styles.help, { color: theme.textSecondary }]}>
      {FEEDBACK_COPY.helper}
    </Text>
  );
}

type SendButtonProps = {
  ready: boolean;
  sending: boolean;
  onPress: () => void;
  buttonRef: RefObject<View | null>;
};

/**
 * Give Feedback (wireframe: one outlined button). Dimmed (0.4) and `aria-disabled` until the form is
 * valid, but still pressable so pressing shows what's missing (6.4-R). A spinner while sending.
 */
export function SendButton({ ready, sending, onPress, buttonRef }: SendButtonProps) {
  const theme = useTheme();
  const dimmed = !ready || sending;
  // Web: react-native-web's Pressable drops `aria-disabled` (it writes its own `disabled` there), and
  // its other route also sets the <button>'s `disabled`, which blocks clicks. So the attribute is set
  // on the element itself; React never writes it while `disabled` is unset, so it stays.
  useEffect(() => {
    const element = buttonRef.current as unknown as { setAttribute?: (name: string, value: string) => void } | null;
    if (!IS_WEB || !element?.setAttribute) return;
    element.setAttribute('aria-disabled', String(dimmed));
  }, [buttonRef, dimmed]);
  const opacityFor = ({ pressed, hovered }: PressableInteractionState) => {
    if (sending) return 1;
    if (!ready) return DIMMED_OPACITY;
    if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
    if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
    return 1;
  };
  return (
    <Pressable
      ref={buttonRef}
      testID="feedback-send"
      role="button"
      aria-label={FEEDBACK_COPY.send}
      aria-disabled={dimmed}
      aria-busy={sending}
      // Only while sending: React Native lets `disabled={false}` override `aria-disabled`, and the
      // dimmed button must stay pressable (6.4-R).
      disabled={sending || undefined}
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.button,
        { backgroundColor: theme.background, borderColor: theme.text, opacity: opacityFor(state) },
      ]}>
      {sending ? (
        <View style={styles.sending}>
          <ActivityIndicator testID="feedback-sending" color={theme.text} />
          <Text aria-hidden style={[styles.buttonLabel, { color: theme.text }]}>
            {FEEDBACK_COPY.sending}
          </Text>
        </View>
      ) : (
        <Text aria-hidden style={[styles.buttonLabel, { color: theme.text }]}>
          {FEEDBACK_COPY.send}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: FEEDBACK_LAYOUT.labelFontSize,
    fontWeight: '700',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TASTE_PICKER_LAYOUT.chipGap,
  },
  input: {
    paddingHorizontal: Spacing.three,
    borderRadius: FEEDBACK_LAYOUT.inputRadius,
    borderWidth: FEEDBACK_LAYOUT.borderWidth,
    fontFamily: Fonts.sans,
    fontSize: FEEDBACK_LAYOUT.inputFontSize,
  },
  message: {
    minHeight: FEEDBACK_LAYOUT.messageMinHeight,
    paddingVertical: 12,
    lineHeight: FEEDBACK_LAYOUT.inputLineHeight,
  },
  underMessage: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  counter: {
    flexShrink: 0,
    textAlign: 'right',
  },
  help: {
    fontFamily: Fonts.sans,
    fontSize: FEEDBACK_LAYOUT.helpFontSize,
    lineHeight: 18,
  },
  checkboxRow: {
    minHeight: FEEDBACK_LAYOUT.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  checkboxLabel: {
    fontFamily: Fonts.sans,
    fontSize: FEEDBACK_LAYOUT.inputFontSize,
  },
  box: {
    width: FEEDBACK_LAYOUT.checkboxSize,
    height: FEEDBACK_LAYOUT.checkboxSize,
    borderRadius: FEEDBACK_LAYOUT.checkboxRadius,
    borderWidth: FEEDBACK_LAYOUT.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A tick drawn as two borders of a turned rectangle (as Settings, 6.2-B).
  tick: {
    width: 7,
    height: 12,
    marginTop: -2,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    transform: [{ rotate: '45deg' }],
  },
  button: {
    minHeight: ONBOARDING_LAYOUT.buttonMinHeight,
    borderRadius: ONBOARDING_LAYOUT.buttonRadius,
    borderWidth: ONBOARDING_LAYOUT.buttonBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  sending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  buttonLabel: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.buttonFontSize,
    fontWeight: '700',
  },
});
