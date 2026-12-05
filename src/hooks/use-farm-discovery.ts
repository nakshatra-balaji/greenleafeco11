import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { HomeData } from '@/hooks/use-role-home-data';
import { type BadgeIcon, listBadgeTypes } from '@/services/badge-service';
import { isAppError, mapError } from '@/services/errors';
import {
  listFarms,
  type ProductCategory,
  type PublicFarmPoint,
  type PublicFarmSummary,
} from '@/services/farm-discovery-service';

/**
 * Farm discovery for community members (GLE-157; badges plan step 3.5). The
 * screen renders whatever this hook returns: the approved, listed farms from
 * the farm discovery service (api.md §5.1).
 */

/** The six practices (ui-spec §3.6). Each earned badge shows its practice's medal. */
export type FarmPractice = 'soil-health' | 'cover-cropping' | 'no-till' | 'water-care' | 'biodiversity' | 'community';

/**
 * Public fields only (api.md §5.1). No contact details, no street address, and
 * no internal farm ID: `id` is the farm's public ID.
 */
export interface DiscoveryFarm {
  id: string;
  name: string;
  city: string;
  /** As the farm entered it, such as California. The samples use two-letter codes. */
  state: string;
  /** Medals for the farm's valid badges, newest first. */
  badges: { practice: FarmPractice }[];
  /** Every valid badge, including any whose type has no medal. */
  badgeCount: number;
  /** Public product categories offered by the farm, for discovery filters. */
  productCategories: ProductCategory[];
  /** An upcoming opportunity accepting volunteers has a spot left (decided 2026-11-16). */
  volunteersNeeded: boolean;
  /** Its public point on the map: exact only if the farm chose that, otherwise about 1 km off. Null when it has none. */
  point: PublicFarmPoint | null;
}

export interface FarmDiscoveryData {
  farms: DiscoveryFarm[];
}

export interface FarmDiscoveryResult {
  state: HomeData<FarmDiscoveryData>;
  /** Loads the list again, for Check again and Retry. */
  refetch: () => void;
}

/** A badge type's icon gives its medal, so renaming a type keeps its medal. */
export const PRACTICE_BY_ICON: Record<BadgeIcon, FarmPractice> = {
  soil: 'soil-health',
  cover: 'cover-cropping',
  leaf: 'no-till',
  water: 'water-care',
  flower: 'biodiversity',
  community: 'community',
};

function toDiscoveryFarm(farm: PublicFarmSummary, practices: ReadonlyMap<string, FarmPractice>): DiscoveryFarm {
  const newestFirst = [...farm.badges].sort((a, b) => Date.parse(b.grantedAt) - Date.parse(a.grantedAt));
  return {
    id: farm.publicId,
    name: farm.name,
    city: farm.location.city ?? '',
    state: farm.location.state ?? '',
    // A badge whose type isn't active has no medal; the count still includes it.
    badges: newestFirst.flatMap((badge) => {
      const practice = practices.get(badge.badgeType);
      return practice ? [{ practice }] : [];
    }),
    badgeCount: farm.badges.length,
    productCategories: farm.productCategories,
    volunteersNeeded: farm.volunteersNeeded,
    point: farm.point,
  };
}

// Every page, so search on the device, by name or city, covers every listed
// farm: a pilot exception to paging (api.md §2.3, project owner 2026-11-16).
async function listAllFarms(): Promise<PublicFarmSummary[]> {
  const farms: PublicFarmSummary[] = [];
  let after: string | undefined;
  do {
    const page = await listFarms({ after });
    farms.push(...page.farms);
    after = page.nextAfter ?? undefined;
  } while (after);
  return farms;
}

async function loadFarms(): Promise<FarmDiscoveryData> {
  const [types, farms] = await Promise.all([listBadgeTypes(), listAllFarms()]);
  const practices = new Map(types.map((type) => [type.name, PRACTICE_BY_ICON[type.icon]]));
  return { farms: farms.map((farm) => toDiscoveryFarm(farm, practices)) };
}

/** Loads the list whenever the Farms tab comes into view, so it's current. */
export function useFarmDiscovery(): FarmDiscoveryResult {
  const [state, setState] = useState<HomeData<FarmDiscoveryData>>({ status: 'loading' });
  // Only the latest load may set the state, so a slower, older one can't
  // replace it. Leaving the tab cancels the load in flight.
  const latest = useRef(0);

  const run = useCallback(() => {
    const request = ++latest.current;
    loadFarms().then(
      (data) => {
        if (latest.current === request) setState({ status: 'ready', data, sample: false });
      },
      (error: unknown) => {
        if (latest.current === request) {
          setState({ status: 'error', message: (isAppError(error) ? error : mapError(error)).message });
        }
      },
    );
    return () => {
      if (latest.current === request) latest.current++;
    };
  }, []);

  useFocusEffect(run);

  const refetch = useCallback(() => {
    setState({ status: 'loading' });
    run();
  }, [run]);

  return { state, refetch };
}
