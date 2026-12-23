import { NetworkStateType, useNetworkState } from 'expo-network';
import { renderHook } from '@testing-library/react-native';

import { networkKindOf, useNetworkKind } from '@/hooks/use-network-kind';
import { mockNetwork } from '@/test-support/expo-network-mock';

describe('networkKindOf', () => {
  it.each([
    [NetworkStateType.CELLULAR, 'cellular'],
    [NetworkStateType.WIFI, 'wifi'],
    [NetworkStateType.UNKNOWN, 'unknown'],
    [undefined, 'unknown'],
    [NetworkStateType.ETHERNET, 'other'],
    [NetworkStateType.VPN, 'other'],
    [NetworkStateType.NONE, 'other'],
    [NetworkStateType.BLUETOOTH, 'other'],
  ] as const)('%s → %s', (type, kind) => {
    expect(networkKindOf(type)).toBe(kind);
  });
});

describe('useNetworkKind', () => {
  afterEach(() => {
    mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
  });

  it('reads mobile data, Wi-Fi and unknown (web) from the device', async () => {
    mockNetwork.state = { type: NetworkStateType.CELLULAR };
    const cellular = await renderHook(() => useNetworkKind());
    expect(cellular.result.current).toBe('cellular');

    mockNetwork.state = { type: NetworkStateType.WIFI };
    const wifi = await renderHook(() => useNetworkKind());
    expect(wifi.result.current).toBe('wifi');

    mockNetwork.state = {};
    const web = await renderHook(() => useNetworkKind());
    expect(web.result.current).toBe('unknown');
  });

  it('follows changes while mounted (Wi-Fi → mobile data)', async () => {
    mockNetwork.state = { type: NetworkStateType.WIFI };
    const { result, rerender } = await renderHook(() => useNetworkKind());
    expect(result.current).toBe('wifi');
    mockNetwork.state = { type: NetworkStateType.CELLULAR };
    await rerender({});
    expect(result.current).toBe('cellular');
    expect(jest.mocked(useNetworkState)).toHaveBeenCalled();
  });
});
