import { act, renderHook } from '@testing-library/react-native';
import * as Location from 'expo-location';

import { useDeviceLocation } from '@/hooks/use-device-location';

// Farm map plan step 6: the member's own location for Farms near me, asked
// for only when turned on.

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 3 },
}));

const mockPermission = jest.mocked(Location.requestForegroundPermissionsAsync);
const mockPosition = jest.mocked(Location.getCurrentPositionAsync);

beforeEach(() => {
  jest.clearAllMocks();
  mockPermission.mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof Location.requestForegroundPermissionsAsync>>);
  mockPosition.mockResolvedValue({ coords: { latitude: 36.7, longitude: -121.65 } } as Awaited<ReturnType<typeof Location.getCurrentPositionAsync>>);
});

describe('useDeviceLocation', () => {
  it('asks nothing until turned on', async () => {
    const { result } = await renderHook(() => useDeviceLocation());
    expect(result.current.location).toEqual({ status: 'off' });
    expect(mockPermission).not.toHaveBeenCalled();
  });

  it('asks for permission, then reads the position at balanced accuracy', async () => {
    const { result } = await renderHook(() => useDeviceLocation());
    await act(() => result.current.request());
    expect(mockPosition).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Balanced });
    expect(result.current.location).toEqual({ status: 'on', point: { latitude: 36.7, longitude: -121.65 } });
  });

  it('says it was refused, without reading the position', async () => {
    mockPermission.mockResolvedValue({ granted: false } as Awaited<ReturnType<typeof Location.requestForegroundPermissionsAsync>>);
    const { result } = await renderHook(() => useDeviceLocation());
    await act(() => result.current.request());
    expect(result.current.location).toEqual({ status: 'denied' });
    expect(mockPosition).not.toHaveBeenCalled();
  });

  it('says it\'s unavailable when the device can\'t give a position', async () => {
    mockPosition.mockRejectedValue(new Error('Location services are disabled'));
    const { result } = await renderHook(() => useDeviceLocation());
    await act(() => result.current.request());
    expect(result.current.location).toEqual({ status: 'unavailable' });
  });

  it('stays off when turned off while it was still asking', async () => {
    let finish: (value: Awaited<ReturnType<typeof Location.getCurrentPositionAsync>>) => void = () => {};
    mockPosition.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { result } = await renderHook(() => useDeviceLocation());
    let pending: Promise<void> = Promise.resolve();
    await act(async () => { pending = result.current.request(); });
    expect(result.current.location).toEqual({ status: 'asking' });
    await act(() => result.current.turnOff());
    await act(async () => {
      finish({ coords: { latitude: 1, longitude: 2 } } as Awaited<ReturnType<typeof Location.getCurrentPositionAsync>>);
      await pending;
    });
    expect(result.current.location).toEqual({ status: 'off' });
  });
});
