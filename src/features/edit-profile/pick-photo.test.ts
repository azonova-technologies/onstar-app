import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { pickPhoto } from '@/features/edit-profile/pick-photo';
import {
  MOCK_JPEG_BASE64,
  MOCK_SAVED_URI,
  mockManipulations,
  mockManipulatorFailure,
} from '@/test-support/expo-image-manipulator-mock';
import { cancelled, denied, granted, picked } from '@/test-support/expo-image-picker-mock';

const picker = jest.mocked(ImagePicker);

describe('pickPhoto (6.3-J, L, M)', () => {
  const os = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    mockManipulations.length = 0;
    mockManipulatorFailure.next = null;
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue(granted() as never);
    picker.requestCameraPermissionsAsync.mockResolvedValue(granted() as never);
    picker.launchImageLibraryAsync.mockResolvedValue(picked() as never);
    picker.launchCameraAsync.mockResolvedValue(picked({ uri: 'file:///camera.jpg' }) as never);
  });

  afterEach(() => {
    Platform.OS = os;
  });

  it('library: asks, opens images only with the square editor, then crops, resizes to 512 and saves a JPEG at 0.8', async () => {
    Platform.OS = 'android';
    await expect(pickPhoto('library')).resolves.toEqual({
      kind: 'picked',
      photo: { uri: MOCK_SAVED_URI, base64: MOCK_JPEG_BASE64 },
    });
    expect(picker.requestMediaLibraryPermissionsAsync).toHaveBeenCalled();
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    expect(mockManipulations).toEqual([
      {
        source: 'file:///picked.heic',
        actions: [
          ['crop', { originX: 0, originY: 500, width: 3000, height: 3000 }],
          ['resize', { width: 512, height: 512 }],
          ['save', { format: 'jpeg', compress: 0.8, base64: true }],
        ],
      },
    ]);
  });

  it('camera: asks for the camera and opens it', async () => {
    Platform.OS = 'android';
    await expect(pickPhoto('camera')).resolves.toMatchObject({ kind: 'picked' });
    expect(picker.requestCameraPermissionsAsync).toHaveBeenCalled();
    expect(picker.launchCameraAsync).toHaveBeenCalled();
    expect(mockManipulations[0]?.source).toBe('file:///camera.jpg');
  });

  it('web: no permission prompt and no editor (the centre square is taken here)', async () => {
    Platform.OS = 'web';
    await pickPhoto('library');
    expect(picker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }));
  });

  it('iOS library: opens without asking, even when library access was refused', async () => {
    Platform.OS = 'ios';
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue(denied(false) as never);
    await expect(pickPhoto('library')).resolves.toMatchObject({ kind: 'picked' });
    expect(picker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  });

  it('permission denied: says whether it can be asked again, opens nothing', async () => {
    Platform.OS = 'android';
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue(denied(false) as never);
    await expect(pickPhoto('library')).resolves.toEqual({ kind: 'denied', source: 'library', canAskAgain: false });
    picker.requestCameraPermissionsAsync.mockResolvedValue(denied(true) as never);
    await expect(pickPhoto('camera')).resolves.toEqual({ kind: 'denied', source: 'camera', canAskAgain: true });
    expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('cancelled: nothing prepared', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(cancelled() as never);
    await expect(pickPhoto('library')).resolves.toEqual({ kind: 'cancelled' });
    expect(mockManipulations).toEqual([]);
  });

  it('a GIF, or a file that can’t be read, is unusable', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(picked({ mimeType: 'image/gif' }) as never);
    await expect(pickPhoto('library')).resolves.toEqual({ kind: 'unusable' });
    picker.launchImageLibraryAsync.mockResolvedValue(picked() as never);
    mockManipulatorFailure.next = new Error('unreadable');
    await expect(pickPhoto('library')).resolves.toEqual({ kind: 'unusable' });
  });

  it('a 0 × 0 size from the gallery is read from the image first', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(picked({ width: 0, height: 0 }) as never);
    await pickPhoto('library');
    // Source size in the mock: 1200 × 800 → a centred 800 square.
    expect(mockManipulations[1]?.actions[0]).toEqual(['crop', { originX: 200, originY: 0, width: 800, height: 800 }]);
  });
});
