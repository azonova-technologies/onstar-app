/** Stand-in for expo-image-picker in Jest (its native module isn't available there). */
export enum PermissionStatus {
  GRANTED = 'granted',
  DENIED = 'denied',
  UNDETERMINED = 'undetermined',
}

type Permission = { granted: boolean; canAskAgain: boolean; status: PermissionStatus; expires: 'never' };

export const granted = (): Permission => ({
  granted: true,
  canAskAgain: true,
  status: PermissionStatus.GRANTED,
  expires: 'never',
});
export const denied = (canAskAgain: boolean): Permission => ({
  granted: false,
  canAskAgain,
  status: PermissionStatus.DENIED,
  expires: 'never',
});

export type MockAsset = { uri: string; width: number; height: number; mimeType?: string };
type PickerResult = { canceled: true; assets: null } | { canceled: false; assets: MockAsset[] };

export const cancelled = (): PickerResult => ({ canceled: true, assets: null });
export const picked = (asset: Partial<MockAsset> = {}): PickerResult => ({
  canceled: false,
  assets: [{ uri: 'file:///picked.heic', width: 3000, height: 4000, mimeType: 'image/jpeg', ...asset }],
});

export const requestMediaLibraryPermissionsAsync = jest.fn(async () => granted());
export const requestCameraPermissionsAsync = jest.fn(async () => granted());
export const getMediaLibraryPermissionsAsync = jest.fn(async () => granted());
export const getCameraPermissionsAsync = jest.fn(async () => granted());
export const launchImageLibraryAsync = jest.fn(async (): Promise<PickerResult> => picked());
export const launchCameraAsync = jest.fn(async (): Promise<PickerResult> => picked({ uri: 'file:///camera.jpg' }));
