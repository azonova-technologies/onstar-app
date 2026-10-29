import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PROFILE_COPY, PROFILE_LAYOUT } from '@/constants/profile-screen';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ProfileAvatarProps = {
  photoUrl: string | null;
  initials: string;
};

/**
 * Wireframe 6.1's photo circle: the Google photo, or initials in a filled circle when there is
 * none or it fails to load (6.1-A). The initials are hidden from screen readers; the name is read next.
 */
export function ProfileAvatar({ photoUrl, initials }: ProfileAvatarProps) {
  const theme = useTheme();
  // Remembers which URL failed, so a new photo URL gets a fresh try without an effect.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== null && failedUrl !== photoUrl;

  if (showPhoto) {
    return (
      <View testID="profile-photo" accessible role="img" aria-label={PROFILE_COPY.photoLabel} style={styles.circle}>
        <Image
          testID="profile-photo-image"
          source={{ uri: photoUrl }}
          style={styles.photo}
          contentFit="cover"
          accessible={false}
          onError={() => setFailedUrl(photoUrl)}
        />
      </View>
    );
  }
  return (
    <View testID="profile-initials" aria-hidden style={[styles.circle, { backgroundColor: theme.backgroundElement }]}>
      <Text style={[styles.initials, { color: theme.text }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: PROFILE_LAYOUT.avatarSize,
    height: PROFILE_LAYOUT.avatarSize,
    borderRadius: PROFILE_LAYOUT.avatarSize / 2,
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
    fontSize: PROFILE_LAYOUT.initialsFontSize,
    fontWeight: '700',
  },
});
