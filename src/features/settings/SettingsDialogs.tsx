import { useRef, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SETTINGS_COPY, SETTINGS_LAYOUT, VIDEO_QUALITIES } from '@/constants/settings';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { BottomSheet, SheetCloseButton } from '@/features/player/BottomSheet';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { VideoQuality } from '@/types/settings';

type SharedProps = {
  visible: boolean;
  /** Phones: a bottom sheet. Desktop: a centred dialog (6.2-O). */
  presentation: 'sheet' | 'dialog';
  reducedMotion: boolean | null;
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  onClose: () => void;
  /** The row that opened it (focus goes back there on iOS / Android; the web does it on its own). */
  returnFocusRef: RefObject<View | null>;
};

type QualityPickerProps = SharedProps & {
  selected: VideoQuality;
  onPick: (quality: VideoQuality) => void;
};

/** Video quality (6.2-D): Auto / 1080p / 720p / 480p as a radio group. Picking saves and closes. */
export function QualityPicker({ selected, onPick, ...shared }: QualityPickerProps) {
  const theme = useTheme();
  const headingRef = useRef<Text>(null);

  return (
    <BottomSheet
      {...shared}
      label={SETTINGS_COPY.qualityTitle}
      testID="settings-quality"
      headingRef={headingRef}>
      <View style={styles.header}>
        <Text ref={headingRef} role="heading" aria-level={2} tabIndex={-1} style={[styles.title, { color: theme.text }]}>
          {SETTINGS_COPY.qualityTitle}
        </Text>
        <SheetCloseButton testID="settings-quality-close" onPress={shared.onClose} />
      </View>
      <View role="radiogroup" aria-label={SETTINGS_COPY.qualityTitle}>
        {VIDEO_QUALITIES.map((option) => {
          const isSelected = option.id === selected;
          return (
            <Pressable
              key={option.id}
              testID={`settings-quality-${option.id}`}
              role="radio"
              aria-checked={isSelected}
              aria-label={option.label}
              onPress={() => onPick(option.id)}
              style={(state: PressableInteractionState) => [
                styles.option,
                { borderBottomColor: theme.backgroundSelected, opacity: pressableOpacity(state) },
              ]}>
              <Text aria-hidden style={[styles.optionLabel, { color: theme.text }]}>
                {option.label}
              </Text>
              <View aria-hidden style={[styles.radio, { borderColor: theme.text }]}>
                {isSelected ? <View style={[styles.radioDot, { backgroundColor: theme.text }]} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.note, { color: theme.textSecondary }]}>{SETTINGS_COPY.qualityNote}</Text>
    </BottomSheet>
  );
}

type LogOutDialogProps = SharedProps & {
  busy: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
};

/** "Log out?" with Log out and Cancel (6.2-J). A failure stays here with a message. */
export function LogOutDialog({ busy, errorMessage, onConfirm, ...shared }: LogOutDialogProps) {
  const theme = useTheme();
  const headingRef = useRef<Text>(null);

  return (
    <BottomSheet {...shared} label={SETTINGS_COPY.logOutTitle} testID="settings-log-out" headingRef={headingRef}>
      <Text ref={headingRef} role="heading" aria-level={2} tabIndex={-1} style={[styles.title, { color: theme.text }]}>
        {SETTINGS_COPY.logOutTitle}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{SETTINGS_COPY.logOutBody}</Text>
      <View style={styles.actions}>
        <OnboardingButton
          label={busy ? SETTINGS_COPY.loggingOut : SETTINGS_COPY.logOut}
          variant="primary"
          onPress={onConfirm}
          disabled={busy}
          busy={busy}
        />
        <OnboardingButton label={SETTINGS_COPY.cancel} variant="secondary" onPress={shared.onClose} disabled={busy} />
      </View>
      {/* Always mounted so the message is read when it appears. */}
      <View aria-live="polite">
        {errorMessage ? (
          <Text testID="settings-log-out-error" style={[styles.body, { color: theme.text }]}>
            {errorMessage}
          </Text>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    fontWeight: '800',
  },
  body: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
  },
  option: {
    minHeight: SETTINGS_LAYOUT.optionMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionLabel: {
    fontFamily: Fonts.sans,
    fontSize: SETTINGS_LAYOUT.rowFontSize,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  note: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: Spacing.two,
  },
});
