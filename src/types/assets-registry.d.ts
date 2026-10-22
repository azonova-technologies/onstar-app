/** Minimal types for the React Native asset registry (no published types). Used on web to resolve bundled videos. */
declare module '@react-native/assets-registry/registry' {
  export type PackagerAsset = {
    httpServerLocation: string;
    name: string;
    type: string;
  };
  export function getAssetByID(assetId: number): PackagerAsset | undefined;
}
