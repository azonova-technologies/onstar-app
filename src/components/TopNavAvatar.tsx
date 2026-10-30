import { Image } from 'expo-image';
import { useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PersonIcon } from '@/components/icons/PersonIcon';
import { APP_NAV_LAYOUT, ICON_SIZE } from '@/constants/app-nav';
import { Fonts } from '@/constants/theme';
import { ProfileAvatarContext } from '@/features/profile/profile-avatar-context';
import { useTheme } from '@/hooks/use-theme';

/**
 * Inside the desktop top bar's Profile button (6.3-P): the same photo / initials as Profile; the
 * person icon for guests, and wherever no `ProfileAvatarProvider` is mounted (older screen tests).
 */
export function TopNavAvatar() {
  const theme = useTheme();
  const avatar = useContext(ProfileAvatarContext);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!avatar) return <PersonIcon color={theme.textSecondary} size={ICON_SIZE * 0.8} />;
  if (avatar.photoUrl && failedUrl !== avatar.photoUrl) {
    const url = avatar.photoUrl;
    return (
      <Image
        testID="top-nav-avatar-photo"
        source={{ uri: url }}
        style={styles.photo}
        contentFit="cover"
        accessible={false}
        onError={() => setFailedUrl(url)}
      />
    );
  }
  return (
    <View testID="top-nav-avatar-initials" aria-hidden style={styles.photo}>
      <Text style={[styles.initials, { color: theme.text }]}>{avatar.initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: APP_NAV_LAYOUT.avatarSize - APP_NAV_LAYOUT.borderWidth * 2,
    height: APP_NAV_LAYOUT.avatarSize - APP_NAV_LAYOUT.borderWidth * 2,
    borderRadius: APP_NAV_LAYOUT.avatarSize / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '700',
  },
});
