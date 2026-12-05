import * as Location from 'expo-location';
import { useCallback, useRef, useState } from 'react';

import type { Coordinates } from '@/utils/distance';

/**
 * The member's own location, for Farms near me (farm map plan step 6). It's
 * asked for only when the member turns Near me on, used on the device to
 * work out distances, and never sent anywhere or stored. On web, this is
 * the browser's location prompt.
 */
export type DeviceLocation =
  | { status: 'off' }
  | { status: 'asking' }
  | { status: 'on'; point: Coordinates }
  /** The member, or their device's settings, refused it. */
  | { status: 'denied' }
  /** Allowed, but the device couldn't say where it is, such as with location services off. */
  | { status: 'unavailable' };

export function useDeviceLocation() {
  const [location, setLocation] = useState<DeviceLocation>({ status: 'off' });
  // Only the latest request may set the location, so turning Near me off
  // while it's asking wins.
  const latest = useRef(0);

  const request = useCallback(async () => {
    const attempt = ++latest.current;
    setLocation({ status: 'asking' });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (attempt !== latest.current) return;
      if (!permission.granted) {
        setLocation({ status: 'denied' });
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (attempt !== latest.current) return;
      setLocation({ status: 'on', point: { latitude: position.coords.latitude, longitude: position.coords.longitude } });
    } catch {
      if (attempt === latest.current) setLocation({ status: 'unavailable' });
    }
  }, []);

  const turnOff = useCallback(() => {
    latest.current += 1;
    setLocation({ status: 'off' });
  }, []);

  return { location, request, turnOff };
}
