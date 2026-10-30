import { Image } from 'expo-image';
import { useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { EDIT_PROFILE_COPY, EDIT_PROFILE_LAYOUT } from '@/constants/edit-profile';
import { SETTINGS_COLORS } from '@/constants/settings';
import { Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

const IS_WEB = Platform.OS === 'web';

/** Error red with enough contrast in both themes (6.2's red: 5.6 : 1 light, 7.2 : 1 dark). */
export function useErrorColor(): string {
  return useColorScheme() === 'dark' ? SETTINGS_COLORS.dangerDark : SETTINGS_COLORS.dangerLight;
}

type PhotoPickerProps = {
  photoUrl: string | null;
  initials: string;
  busy: boolean;
  disabled: boolean;
  /** Web: "Remove photo" sits under Change photo (phones have it in the sheet, 6.3-J). */
  showRemove: boolean;
  notice: { message: string; openSettings: boolean } | null;
  onChange: () => void;
  onRemove: () => void;
  onOpenSettings: () => void;
  changeRef: Ref<View>;
};

/** Wireframe 6.3: the photo circle and "Change photo" under it, plus any picking problem. */
export function PhotoPicker({
  photoUrl,
  initials,
  busy,
  disabled,
  showRemove,
  notice,
  onChange,
  onRemove,
  onOpenSettings,
  changeRef,
}: PhotoPickerProps) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== null && failedUrl !== photoUrl;

  return (
    <View testID="edit-profile-photo-area" style={styles.photoArea}>
      {showPhoto ? (
        <View testID="edit-profile-photo" accessible role="img" aria-label={EDIT_PROFILE_COPY.photoLabel} style={styles.circle}>
          <Image
            testID="edit-profile-photo-image"
            source={{ uri: photoUrl }}
            style={styles.photo}
            contentFit="cover"
            accessible={false}
            onError={() => setFailedUrl(photoUrl)}
          />
        </View>
      ) : (
        <View testID="edit-profile-initials" aria-hidden style={[styles.circle, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.initials, { color: theme.text }]}>{initials}</Text>
        </View>
      )}
      {busy ? (
        <View style={styles.busy} pointerEvents="none">
          <ActivityIndicator color={theme.text} aria-label={EDIT_PROFILE_COPY.changePhoto} />
        </View>
      ) : null}

      <View style={styles.photoActions}>
        <Pressable
          ref={changeRef}
          testID="edit-profile-change-photo"
          role="button"
          onPress={onChange}
          disabled={disabled}
          aria-disabled={disabled}
          style={(state: PressableInteractionState) => [styles.textButton, { opacity: disabled ? 0.5 : pressableOpacity(state) }]}>
          <Text style={[styles.textButtonLabel, { color: theme.text }]}>{EDIT_PROFILE_COPY.changePhoto}</Text>
        </Pressable>
        {showRemove ? (
          <Pressable
            testID="edit-profile-remove-photo"
            role="button"
            onPress={onRemove}
            disabled={disabled}
            aria-disabled={disabled}
            style={(state: PressableInteractionState) => [styles.textButton, { opacity: disabled ? 0.5 : pressableOpacity(state) }]}>
            <Text style={[styles.textButtonLabel, { color: theme.textSecondary }]}>{EDIT_PROFILE_COPY.removePhoto}</Text>
          </Pressable>
        ) : null}
      </View>

      {notice ? (
        <View testID="edit-profile-photo-notice" style={styles.notice}>
          <Text style={[styles.help, styles.centred, { color: errorColor }]}>{notice.message}</Text>
          {notice.openSettings ? (
            <Pressable
              testID="edit-profile-open-settings"
              role="button"
              onPress={onOpenSettings}
              style={(state: PressableInteractionState) => [styles.textButton, { opacity: pressableOpacity(state) }]}>
              <Text style={[styles.textButtonLabel, { color: theme.text }]}>{EDIT_PROFILE_COPY.openSettings}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

type TextFieldProps = {
  id: 'name' | 'email';
  label: string;
  value: string;
  error: string | null;
  help?: string;
  placeholder?: string;
  editable: boolean;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  onSubmit: () => void;
  inputRef?: Ref<TextInput>;
  inputProps?: TextInputProps;
};

/**
 * A labelled field with its error under it (6.3 brief §3). The input is named by the label; on the web the
 * error and help are linked with `aria-describedby` and `aria-invalid`; on phones they are its hint.
 */
export function TextField({
  id,
  label,
  value,
  error,
  help,
  placeholder,
  editable,
  onChangeText,
  onBlur,
  onSubmit,
  inputRef,
  inputProps,
}: TextFieldProps) {
  const theme = useTheme();
  const errorColor = useErrorColor();
  const errorId = `edit-profile-${id}-error`;
  const helpId = `edit-profile-${id}-help`;
  const describedBy = [error ? errorId : null, help ? helpId : null].filter(Boolean).join(' ');
  const linkProps = (
    IS_WEB
      ? { 'aria-describedby': describedBy || undefined, 'aria-invalid': error ? true : undefined }
      : { accessibilityHint: [error, help].filter(Boolean).join(' ') || undefined }
  ) as object;

  return (
    <View style={styles.field}>
      <Text aria-hidden style={[styles.label, { color: theme.text }]}>
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        testID={`edit-profile-${id}`}
        aria-label={label}
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        editable={editable}
        {...(IS_WEB ? { blurOnSubmit: false } : { submitBehavior: 'submit' as const })}
        {...linkProps}
        {...inputProps}
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: error ? errorColor : theme.text,
            backgroundColor: theme.background,
          },
        ]}
      />
      {error ? (
        <Text testID={errorId} nativeID={errorId} style={[styles.help, { color: errorColor }]}>
          {error}
        </Text>
      ) : null}
      {help ? (
        <Text testID={helpId} nativeID={helpId} style={[styles.help, { color: theme.textSecondary }]}>
          {help}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Mobile number (6.3-F): a greyed, read-only box. Mobile sign-in with OTP comes later; tapping
 * anywhere on it says so. One button named "Mobile number, coming soon".
 */
export function MobileNumberBox({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text aria-hidden style={[styles.label, { color: theme.text }]}>
        {EDIT_PROFILE_COPY.mobile}
      </Text>
      <Pressable
        testID="edit-profile-mobile"
        role="button"
        aria-label={EDIT_PROFILE_COPY.mobileLabel}
        onPress={onPress}
        style={(state: PressableInteractionState) => [
          styles.input,
          styles.mobileBox,
          {
            borderColor: theme.backgroundSelected,
            backgroundColor: theme.backgroundElement,
            opacity: pressableOpacity(state),
          },
        ]}>
        <Text aria-hidden style={[styles.mobileText, { color: theme.textSecondary }]}>
          {EDIT_PROFILE_COPY.mobilePlaceholder}
        </Text>
      </Pressable>
      <Text aria-hidden testID="edit-profile-mobile-help" style={[styles.help, { color: theme.textSecondary }]}>
        {EDIT_PROFILE_COPY.mobileHelp}
      </Text>
    </View>
  );
}

/** First draw while the profile loads (6.3 brief: no full-screen spinner). */
export function FormSkeleton() {
  const theme = useTheme();
  const block = { backgroundColor: theme.backgroundElement };
  return (
    <View testID="edit-profile-skeleton" role="progressbar" aria-label={EDIT_PROFILE_COPY.loading} aria-busy style={styles.form}>
      <View style={styles.photoArea}>
        <View style={[styles.circle, block]} />
        <View style={[styles.skeletonLine, block, styles.skeletonShort]} />
      </View>
      {[0, 1, 2].map((key) => (
        <View key={key} style={styles.field}>
          <View style={[styles.skeletonLine, block, styles.skeletonLabel]} />
          <View style={[styles.input, block, { borderColor: theme.backgroundSelected }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.four,
  },
  photoArea: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  circle: {
    width: EDIT_PROFILE_LAYOUT.photoSize,
    height: EDIT_PROFILE_LAYOUT.photoSize,
    borderRadius: EDIT_PROFILE_LAYOUT.photoSize / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  initials: {
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.initialsFontSize,
    fontWeight: '700',
  },
  busy: {
    position: 'absolute',
    top: 0,
    width: EDIT_PROFILE_LAYOUT.photoSize,
    height: EDIT_PROFILE_LAYOUT.photoSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  textButton: {
    minHeight: EDIT_PROFILE_LAYOUT.minTouchTarget,
    minWidth: EDIT_PROFILE_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textButtonLabel: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '700',
  },
  notice: {
    alignItems: 'center',
  },
  centred: {
    textAlign: 'center',
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.labelFontSize,
    fontWeight: '700',
  },
  input: {
    minHeight: EDIT_PROFILE_LAYOUT.inputMinHeight,
    paddingHorizontal: Spacing.three,
    borderRadius: EDIT_PROFILE_LAYOUT.inputRadius,
    borderWidth: EDIT_PROFILE_LAYOUT.borderWidth,
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.inputFontSize,
  },
  mobileBox: {
    justifyContent: 'center',
  },
  mobileText: {
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.inputFontSize,
  },
  help: {
    fontFamily: Fonts.sans,
    fontSize: EDIT_PROFILE_LAYOUT.helpFontSize,
    lineHeight: 18,
  },
  skeletonLine: {
    height: 14,
    borderRadius: 4,
  },
  skeletonShort: {
    width: 100,
    marginTop: Spacing.two,
  },
  skeletonLabel: {
    width: 80,
  },
});
