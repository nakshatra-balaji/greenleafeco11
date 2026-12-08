// Farm discovery helpers (GLE-157): search on the device, and the words the
// farm card shows and reads out.

import { usStateName } from '@/constants/us-states';
import type { DiscoveryFarm, FarmPractice } from '@/hooks/use-farm-discovery';
import type { ProductCategory } from '@/services/farm-discovery-service';

/** The card shows up to six badge seals, then a "+N" pill. */
export const MAX_MEDALS = 6;

export interface FarmDiscoveryFilters {
  productCategory?: ProductCategory;
  practice?: FarmPractice;
  state?: string;
}

/** Farms matching search and every selected public-data filter. */
export function filterFarms(farms: DiscoveryFarm[], query: string, filters: FarmDiscoveryFilters = {}): DiscoveryFarm[] {
  const needle = query.trim().toLowerCase();
  return farms.filter((farm) => {
    const searchMatches = !needle || farm.name.toLowerCase().includes(needle) || farm.city.toLowerCase().includes(needle);
    const productMatches = !filters.productCategory || farm.productCategories.includes(filters.productCategory);
    const badgeMatches = !filters.practice || farm.badges.some((badge) => badge.practice === filters.practice);
    const stateMatches = !filters.state || farm.state.toLowerCase() === filters.state.toLowerCase();
    return searchMatches && productMatches && badgeMatches && stateMatches;
  });
}

/** "badge" or "badges", for the stat pill. */
export function badgeWord(count: number): string {
  return count === 1 ? 'badge' : 'badges';
}

/** How many badges the "+N" pill counts, or 0 when every badge has a medal. */
export function hiddenBadgeCount(farm: DiscoveryFarm): number {
  return Math.max(0, farm.badgeCount - Math.min(farm.badges.length, MAX_MEDALS));
}

/** The whole card in one label: "Clover Creek Farm, Asheville, North Carolina, 3 badges, volunteers needed". */
export function farmCardLabel(farm: DiscoveryFarm): string {
  const parts = [farm.name, farm.city, usStateName(farm.state), `${farm.badgeCount} ${badgeWord(farm.badgeCount)}`];
  if (farm.volunteersNeeded) parts.push('volunteers needed');
  return parts.join(', ');
}
