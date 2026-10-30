import { useRef, type RefObject } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EDIT_PROFILE_COPY } from '@/constants/edit-profile';
import { Fonts, Spacing } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { BottomSheet } from '@/features/player/BottomSheet';
import { useTheme } from '@/hooks/use-theme';
import type { Toast } from '@/hooks/use-toast';

type SharedProps = {
  visible: boolean;
  /** Phones: a bottom sheet. Desktop: a centred dialog (as 6.2-O). */
  presentation: 'sheet' | 'dialog';
  reducedMotion: boolean | null;
  toast: Pick<Toast, 'message' | 'id' | 'silent'>;
  onClose: () => void;
  /** Without it, focus goes back to whatever opened the dialog (react-native-web does this). */
  returnFocusRef?: RefObject<View | null>;
};

type PhotoSheetProps = SharedProps & {
  canRemove: boolean;
  onTakePhoto: () => void;
  onChooseFromLibrary: () => void;
  onRemove: () => void;
};

/** Phones (6.3-J): Take photo · Choose from library · Remove photo (when there is one) · Cancel. */
export function PhotoSheet({ canRemove, onTakePhoto, onChooseFromLibrary, onRemove, ...shared }: PhotoSheetProps) {
  const theme = useTheme();
  const headingRef = useRef<Text>(null);
  return (
    <BottomSheet {...shared} label={EDIT_PROFILE_COPY.photoSheetTitle} testID="edit-profile-photo-sheet" headingRef={headingRef}>
      <Text ref={headingRef} role="heading" aria-level={2} tabIndex={-1} style={[styles.title, { color: theme.text }]}>
        {EDIT_PROFILE_COPY.photoSheetTitle}
      </Text>
      <View style={styles.actions}>
        <OnboardingButton label={EDIT_PROFILE_COPY.takePhoto} variant="secondary" onPress={onTakePhoto} />
        <OnboardingButton label={EDIT_PROFILE_COPY.chooseFromLibrary} variant="secondary" onPress={onChooseFromLibrary} />
        {canRemove ? <OnboardingButton label={EDIT_PROFILE_COPY.removePhoto} variant="secondary" onPress={onRemove} /> : null}
        <OnboardingButton label={EDIT_PROFILE_COPY.cancel} variant="text" onPress={shared.onClose} />
      </View>
    </BottomSheet>
  );
}

type DiscardDialogProps = SharedProps & {
  onDiscard: () => void;
  /** Feedback's own wording (6.4-M); Edit profile's by default. */
  title?: string;
  body?: string;
  testID?: string;
};

/** "Discard changes?" when leaving with unsaved edits (6.3 brief): Discard / Keep editing. Feedback reuses it (6.4-M). */
export function DiscardDialog({
  onDiscard,
  title = EDIT_PROFILE_COPY.discardTitle,
  body = EDIT_PROFILE_COPY.discardBody,
  testID = 'edit-profile-discard',
  ...shared
}: DiscardDialogProps) {
  const theme = useTheme();
  const headingRef = useRef<Text>(null);
  return (
    <BottomSheet {...shared} label={title} testID={testID} headingRef={headingRef}>
      <Text ref={headingRef} role="heading" aria-level={2} tabIndex={-1} style={[styles.title, { color: theme.text }]}>
        {title}
      </Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>{body}</Text>
      <View style={styles.actions}>
        <OnboardingButton label={EDIT_PROFILE_COPY.discard} variant="primary" onPress={onDiscard} />
        <OnboardingButton label={EDIT_PROFILE_COPY.keepEditing} variant="secondary" onPress={shared.onClose} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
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
  actions: {
    gap: Spacing.two,
  },
});
