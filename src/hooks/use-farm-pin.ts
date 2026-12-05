import { useCallback, useState } from 'react';

import { isAppError, mapError } from '@/services/errors';
import { geocodeMyFarm, getMyFarm, setFarmLocation, setShowExactLocation, type Farm } from '@/services/farm-service';
import type { Coordinates } from '@/utils/distance';

/**
 * The farm's pin on the Location step and in Farm settings (farm map plan
 * step 5): geocoding its saved address, placing the pin itself, and the
 * choice of showing the exact location. Each change hands the farm, read
 * again, to `onFarm`, so the signed-in state stays current.
 */
export type FarmPinStatus =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'matched'; matchedAddress: string }
  | { kind: 'not_found' }
  | { kind: 'placing' }
  | { kind: 'placed' }
  | { kind: 'error'; message: string };

function messageOf(error: unknown): string {
  return (isAppError(error) ? error : mapError(error)).message;
}

export function useFarmPin(onFarm: (farm: Farm) => void) {
  const [status, setStatus] = useState<FarmPinStatus>({ kind: 'idle' });
  const [savingChoice, setSavingChoice] = useState(false);
  const [choiceError, setChoiceError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const farm = await getMyFarm();
    if (farm) onFarm(farm);
  }, [onFarm]);

  /** Looks the saved address up and saves its point. Never undoes the address. */
  const locate = useCallback(async () => {
    setStatus({ kind: 'locating' });
    try {
      const result = await geocodeMyFarm();
      await refresh();
      setStatus(result.status === 'matched' ? { kind: 'matched', matchedAddress: result.matchedAddress } : { kind: 'not_found' });
    } catch (error) {
      setStatus({ kind: 'error', message: messageOf(error) });
    }
  }, [refresh]);

  /** Puts the farm's own pin at the point. */
  const place = useCallback(async (point: Coordinates) => {
    setStatus({ kind: 'placing' });
    try {
      await setFarmLocation(point.latitude, point.longitude);
      await refresh();
      setStatus({ kind: 'placed' });
    } catch (error) {
      setStatus({ kind: 'error', message: messageOf(error) });
    }
  }, [refresh]);

  /** Whether farm browsing shows the exact point, or about 1 km off. */
  const setShowExact = useCallback(async (farmId: string, show: boolean) => {
    setSavingChoice(true);
    setChoiceError(null);
    try {
      onFarm(await setShowExactLocation(farmId, show));
    } catch (error) {
      setChoiceError(messageOf(error));
    } finally {
      setSavingChoice(false);
    }
  }, [onFarm]);

  return { status, locate, place, setShowExact, savingChoice, choiceError };
}
