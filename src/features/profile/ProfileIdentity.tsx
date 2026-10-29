import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PROFILE_COPY, PROFILE_LAYOUT } from '@/constants/profile-screen';
import { Fonts, Spacing } from '@/constants/theme';
import { ProfileAvatar } from '@/features/profile/ProfileAvatar';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';
import type { ProfileIdentity as Identity } from '@/types/profile';

type ProfileIdentityProps = {
  identity: Extract<Identity, { kind: 'signedIn' }>;
  onEdit: () => void;
  editRef: (node: View | null) => void;
};

/** Wireframe 6.1: photo · [Name] / email (no phone number, 6.1-A) · Edit. */
export function ProfileIdentity({ identity, onEdit, editRef }: ProfileIdentityProps) {
  const theme = useTheme();
  return (
    <View testID="profile-identity" style={styles.row}>
      <ProfileAvatar photoUrl={identity.photoUrl} initials={identity.initials} />
      <View style={styles.text}>
        <Text testID="profile-name" numberOfLines={1} style={[styles.name, { color: theme.text }]}>
          {identity.name}
        </Text>
        {identity.email ? (
          <Text testID="profile-email" numberOfLines={1} style={[styles.email, { color: theme.textSecondary }]}>
            {identity.email}
          </Text>
        ) : null}
      </View>
      <Pressable
        ref={editRef}
        testID="profile-edit"
        role="button"
        aria-label={PROFILE_COPY.editLabel}
        onPress={onEdit}
        style={(state: PressableInteractionState) => [
          styles.edit,
          { borderColor: theme.text, opacity: pressableOpacity(state) },
        ]}>
        <Text aria-hidden style={[styles.editLabel, { color: theme.text }]}>
          {PROFILE_COPY.edit}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  name: {
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.nameFontSize,
    fontWeight: '700',
  },
  email: {
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.emailFontSize,
  },
  edit: {
    minHeight: PROFILE_LAYOUT.minTouchTarget,
    minWidth: PROFILE_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.three,
    borderRadius: PROFILE_LAYOUT.editRadius,
    borderWidth: PROFILE_LAYOUT.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editLabel: {
    fontFamily: Fonts.sans,
    fontSize: PROFILE_LAYOUT.editFontSize,
    fontWeight: '700',
  },
});
