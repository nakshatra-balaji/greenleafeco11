import { useCallback, useState } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import type { HomeData } from '@/hooks/use-role-home-data';

/**
 * Farm discovery for community members (GLE-157). Like the role homes, the
 * screen renders whatever this hook returns: labeled sample data in development
 * builds and a "not connected yet" state in production builds.
 */

/** The six practices (ui-spec §3.6). Each earned badge shows its practice's medal. */
export type FarmPractice = 'soil-health' | 'cover-cropping' | 'no-till' | 'water-care' | 'biodiversity' | 'community';

/**
 * Public fields only (api.md §5.1). No contact details, no street address, and
 * no internal farm ID: `id` stands in for the public farm identifier that the
 * data model doesn't define yet (api.md §5.1).
 */
export interface DiscoveryFarm {
  id: string;
  name: string;
  city: string;
  /** Two-letter US state code. */
  state: string;
  /** Earned badges, newest first. */
  badges: { practice: FarmPractice }[];
  badgeCount: number;
  /** TODO: not among the approved public fields yet (api.md §5.1). */
  volunteersNeeded: boolean;
}

export interface FarmDiscoveryData {
  farms: DiscoveryFarm[];
}

export interface FarmDiscoveryResult {
  state: HomeData<FarmDiscoveryData>;
  /** Loads the list again, for Check again and Retry. */
  refetch: () => void;
}

function load(): HomeData<FarmDiscoveryData> {
  return SHOW_SAMPLE_HOME_DATA ? { status: 'ready', data: { farms: sampleDiscoveryFarms() }, sample: true } : { status: 'unavailable' };
}

// TODO: replace the body with a service over the public_farms projection
// (api.md §5.1) once it carries badges and a public farm identifier. GLE-157 is
// frontend only.
export function useFarmDiscovery(): FarmDiscoveryResult {
  const [state, setState] = useState<HomeData<FarmDiscoveryData>>(load);
  const refetch = useCallback(() => setState(load()), []);
  return { state, refetch };
}
