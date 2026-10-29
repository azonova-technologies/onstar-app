/** Stand-in for expo-network in Jest (its native listener isn't available there). */
export enum NetworkStateType {
  NONE = 'NONE',
  UNKNOWN = 'UNKNOWN',
  CELLULAR = 'CELLULAR',
  WIFI = 'WIFI',
  BLUETOOTH = 'BLUETOOTH',
  ETHERNET = 'ETHERNET',
  WIMAX = 'WIMAX',
  VPN = 'VPN',
  OTHER = 'OTHER',
}

export type NetworkState = { type?: NetworkStateType; isConnected?: boolean; isInternetReachable?: boolean };

/** Tests set this to try mobile data / Wi-Fi; defaults to Wi-Fi. */
export const mockNetwork: { state: NetworkState } = {
  state: { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true },
};

export const useNetworkState = jest.fn((): NetworkState => mockNetwork.state);
export const getNetworkStateAsync = jest.fn(async (): Promise<NetworkState> => mockNetwork.state);
export const addNetworkStateListener = jest.fn(() => ({ remove: jest.fn() }));
