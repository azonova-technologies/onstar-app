import { useRef, type Ref, type RefObject } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { WarningIcon } from '@/components/icons/WarningIcon';
import {
  DELETE_ACCOUNT_COLORS,
  DELETE_ACCOUNT_COPY,
  DELETE_ACCOUNT_LAYOUT,
  DELETE_CONFIRM_INPUT_MAX,
  DELETE_DIMMED_OPACITY,
} from '@/constants/delete-account';
import { ONBOARDING_INTERACTION, ONBOARDING_LAYOUT } from '@/constants/onboarding';
import { Fonts, Spacing } from '@/constants/theme';
import { useErrorColor } from '@/features/edit-profile/EditProfileFields';
import { useTheme } from '@/hooks/use-theme';
import { useWebAriaDisabled } from '@/hooks/use-web-aria-disabled';
import type { PressableInteractionState } from '@/types/onboarding';

const IS_WEB = Platform.OS === 'web';
const CONFIRM_ERROR_ID = 'delete-account-confirm-error';

/**
 * The red warning triangle in a red-outlined circle (wireframe 6.5). Decorative. Centred on phones;
 * at the start of the column on desktop, where the title is left-aligned too.
 */
export function WarningBadge({ alignStart = false }: { alignStart?: boolean }) {
  const theme = useTheme();
  const red = useErrorColor();
  return (
    <View
      aria-hidden
      testID="delete-account-icon"
      style={[
        styles.badge,
        { borderColor: red, backgroundColor: theme.background, alignSelf: alignStart ? 'flex-start' : 'center' },
      ]}>
      <WarningIcon color={red} markColor={theme.background} size={34} />
    </View>
  );
}

/** "This permanently removes:" and the four bullets (6.5-B). */
export function RemovesList() {
  const theme = useTheme();
  return (
    <View style={styles.removes}>
      <Text style={[styles.body, { color: theme.text }]}>{DELETE_ACCOUNT_COPY.removesIntro}</Text>
      <View role="list" testID="delete-account-removes" style={styles.list}>
        {DELETE_ACCOUNT_COPY.removes.map((item) => (
          <View key={item} role="listitem" style={styles.bullet}>
            <Text aria-hidden style={[styles.body, styles.dot, { color: theme.text }]}>
              •
            </Text>
            <Text style={[styles.body, styles.flex, { color: theme.text }]}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The bordered VIP note (static while in-app purchases are deferred, 6.5-B). */
export function VipNote() {
  const theme = useTheme();
  return (
    <View testID="delete-account-vip-note" style={[styles.note, { borderColor: theme.backgroundSelected }]}>
      <Text style={[styles.noteText, { color: theme.text }]}>{DELETE_ACCOUNT_COPY.vipNote}</Text>
    </View>
  );
}

type ConfirmFieldProps = {
  value: string;
  error: string | null;
  editable: boolean;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  inputRef: Ref<TextInput>;
};

/**
 * "Type DELETE to confirm" (6.5-C): capitals by default, no autocorrect or spell check, paste allowed.
 * Enter presses Delete my account. The hint below it is linked to it (6.5-D).
 */
export function ConfirmField({ value, error, editable, onChangeText, onSubmit, inputRef }: ConfirmFieldProps) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const described = IS_WEB
    ? { 'aria-describedby': error ? CONFIRM_ERROR_ID : undefined, 'aria-invalid': error ? true : undefined }
    : { accessibilityHint: error ?? undefined };
  return (
    <View style={styles.field}>
      <Text aria-hidden style={[styles.label, { color: theme.text }]}>
        {DELETE_ACCOUNT_COPY.confirmLabel}
      </Text>
      <TextInput
        ref={inputRef}
        testID="delete-account-confirm"
        aria-label={DELETE_ACCOUNT_COPY.confirmLabel}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={DELETE_ACCOUNT_COPY.confirmPlaceholder}
        placeholderTextColor={theme.textSecondary}
        editable={editable}
        readOnly={!editable}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        maxLength={DELETE_CONFIRM_INPUT_MAX}
        {...described}
        style={[
          styles.input,
          { color: theme.text, borderColor: error ? errorColor : theme.text, backgroundColor: theme.background },
        ]}
      />
      {error ? (
        <Text testID={CONFIRM_ERROR_ID} nativeID={CONFIRM_ERROR_ID} style={[styles.help, { color: errorColor }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type DeleteButtonsProps = {
  confirmed: boolean;
  deleting: boolean;
  onDelete: () => void;
  onCancel: () => void;
  buttonRef: RefObject<View | null>;
};

/**
 * "Delete my account" (filled red, white text, 6.5-E) and "Cancel" under it. Dimmed and
 * `aria-disabled` until DELETE is typed, but still pressable (as 6.4-R). A spinner while deleting,
 * when Cancel is locked too (6.5-H).
 */
export function DeleteButtons({ confirmed, deleting, onDelete, onCancel, buttonRef }: DeleteButtonsProps) {
  const dimmed = !confirmed || deleting;
  useWebAriaDisabled(buttonRef, dimmed);
  const opacityFor = ({ pressed, hovered }: PressableInteractionState) => {
    if (deleting) return 1;
    if (!confirmed) return DELETE_DIMMED_OPACITY;
    if (pressed) return ONBOARDING_INTERACTION.pressedOpacity;
    if (hovered) return ONBOARDING_INTERACTION.hoveredOpacity;
    return 1;
  };
  return (
    <View style={styles.buttons}>
      <Pressable
        ref={buttonRef}
        testID="delete-account-submit"
        role="button"
        aria-label={DELETE_ACCOUNT_COPY.delete}
        aria-disabled={dimmed}
        aria-busy={deleting}
        // Only while deleting: React Native lets `disabled={false}` override `aria-disabled` (6.4 §6).
        disabled={deleting || undefined}
        onPress={onDelete}
        style={(state: PressableInteractionState) => [
          styles.button,
          { backgroundColor: DELETE_ACCOUNT_COLORS.buttonFill, opacity: opacityFor(state) },
        ]}>
        {deleting ? (
          <View style={styles.deleting}>
            <ActivityIndicator testID="delete-account-spinner" color={DELETE_ACCOUNT_COLORS.buttonText} />
            <Text aria-hidden style={[styles.buttonLabel, { color: DELETE_ACCOUNT_COLORS.buttonText }]}>
              {DELETE_ACCOUNT_COPY.deleting}
            </Text>
          </View>
        ) : (
          <Text aria-hidden style={[styles.buttonLabel, { color: DELETE_ACCOUNT_COLORS.buttonText }]}>
            {DELETE_ACCOUNT_COPY.delete}
          </Text>
        )}
      </Pressable>
      <CancelButton deleting={deleting} onPress={onCancel} />
    </View>
  );
}

function CancelButton({ deleting, onPress }: { deleting: boolean; onPress: () => void }) {
  const theme = useTheme();
  const cancelRef = useRef<View | null>(null);
  useWebAriaDisabled(cancelRef, deleting);
  return (
    <Pressable
      ref={cancelRef}
      testID="delete-account-cancel"
      role="button"
      aria-label={DELETE_ACCOUNT_COPY.cancel}
      aria-disabled={deleting}
      disabled={deleting || undefined}
      onPress={onPress}
      style={(state: PressableInteractionState) => [
        styles.cancel,
        {
          opacity: deleting
            ? ONBOARDING_INTERACTION.disabledOpacity
            : state.pressed
              ? ONBOARDING_INTERACTION.pressedOpacity
              : state.hovered
                ? ONBOARDING_INTERACTION.hoveredOpacity
                : 1,
        },
      ]}>
      <Text aria-hidden style={[styles.cancelLabel, { color: theme.text }]}>
        {DELETE_ACCOUNT_COPY.cancel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    width: DELETE_ACCOUNT_LAYOUT.iconCircle,
    height: DELETE_ACCOUNT_LAYOUT.iconCircle,
    borderRadius: DELETE_ACCOUNT_LAYOUT.iconCircle / 2,
    borderWidth: DELETE_ACCOUNT_LAYOUT.iconBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removes: {
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.one,
  },
  bullet: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingLeft: Spacing.one,
  },
  dot: {
    width: 12,
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: DELETE_ACCOUNT_LAYOUT.bodyFontSize,
    lineHeight: DELETE_ACCOUNT_LAYOUT.bodyLineHeight,
  },
  note: {
    borderWidth: DELETE_ACCOUNT_LAYOUT.borderWidth,
    borderRadius: DELETE_ACCOUNT_LAYOUT.noteRadius,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  noteText: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: DELETE_ACCOUNT_LAYOUT.labelFontSize,
    fontWeight: '700',
  },
  input: {
    minHeight: DELETE_ACCOUNT_LAYOUT.inputHeight,
    paddingHorizontal: Spacing.three,
    borderRadius: DELETE_ACCOUNT_LAYOUT.inputRadius,
    borderWidth: DELETE_ACCOUNT_LAYOUT.borderWidth,
    fontFamily: Fonts.sans,
    fontSize: DELETE_ACCOUNT_LAYOUT.bodyFontSize,
  },
  help: {
    fontFamily: Fonts.sans,
    fontSize: DELETE_ACCOUNT_LAYOUT.helpFontSize,
    lineHeight: 18,
  },
  buttons: {
    gap: Spacing.one,
  },
  button: {
    minHeight: ONBOARDING_LAYOUT.buttonMinHeight,
    borderRadius: ONBOARDING_LAYOUT.buttonRadius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  deleting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  buttonLabel: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.buttonFontSize,
    fontWeight: '700',
  },
  cancel: {
    minHeight: DELETE_ACCOUNT_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  cancelLabel: {
    fontFamily: Fonts.sans,
    fontSize: ONBOARDING_LAYOUT.buttonFontSize,
    fontWeight: '600',
  },
});
