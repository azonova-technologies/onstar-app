import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { AVATAR_IMAGE } from '@/constants/edit-profile';
import { squareCrop } from '@/features/edit-profile/edit-profile';
import type { PhotoSource, PickPhotoResult, PreparedPhoto } from '@/types/edit-profile';

/** Animated GIFs would lose their animation and can't be read on every platform (6.3-L). */
const UNSUPPORTED_TYPES = new Set(['image/gif']);

/**
 * Square crop → 512 × 512 → JPEG at 0.8 (6.3-L). Phones have usually cropped already in the
 * picker's editor; the web has no editor, so the centre square is taken here on every platform.
 */
export async function preparePhoto(asset: { uri: string; width: number; height: number }): Promise<PreparedPhoto> {
  let { width, height } = asset;
  if (!width || !height) {
    // Some Android galleries report 0 × 0: read the size from the image itself.
    const original = await ImageManipulator.manipulate(asset.uri).renderAsync();
    width = original.width;
    height = original.height;
  }
  const rendered = await ImageManipulator.manipulate(asset.uri)
    .crop(squareCrop(width, height))
    .resize({ width: AVATAR_IMAGE.size, height: AVATAR_IMAGE.size })
    .renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: AVATAR_IMAGE.compress, base64: true });
  if (!saved.base64) throw new Error('The photo could not be read.');
  return { uri: saved.uri, base64: saved.base64 };
}

async function askPermission(source: PhotoSource) {
  return source === 'camera'
    ? ImagePicker.requestCameraPermissionsAsync()
    : ImagePicker.requestMediaLibraryPermissionsAsync();
}

/**
 * Opens the camera or the photo library (6.3-J), then prepares the picked photo. On web the
 * browser's file dialog opens (it must be called straight from the click; permissions don't apply).
 */
export async function pickPhoto(source: PhotoSource): Promise<PickPhotoResult> {
  // Only the camera needs permission. The library picker needs none (Expo docs), and on Android 13+ the
  // legacy storage permission is never granted, so asking first made "Choose from library" fail (R23).
  const needsPermission = Platform.OS !== 'web' && source === 'camera';
  if (needsPermission) {
    const permission = await askPermission(source);
    if (!permission.granted) return { kind: 'denied', source, canAskAgain: permission.canAskAgain };
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: Platform.OS !== 'web',
    aspect: [1, 1],
    quality: 1,
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return { kind: 'cancelled' };
  if (asset.mimeType && UNSUPPORTED_TYPES.has(asset.mimeType)) return { kind: 'unusable' };

  try {
    return { kind: 'picked', photo: await preparePhoto(asset) };
  } catch {
    return { kind: 'unusable' };
  }
}
