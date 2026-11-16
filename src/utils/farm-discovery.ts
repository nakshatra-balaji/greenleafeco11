// Farm discovery helpers (GLE-157): search on the device, and the words the
// farm card shows and reads out.

import { usStateName } from '@/constants/us-states';
import type { DiscoveryFarm } from '@/hooks/use-farm-discovery';

/** The card shows up to four medals, then a "+N" pill. */
export const MAX_MEDALS = 4;

/** Farms whose name or city contains the query, ignoring case and surrounding spaces. */
export function filterFarms(farms: DiscoveryFarm[], query: string): DiscoveryFarm[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return farms;
  return farms.filter((farm) => farm.name.toLowerCase().includes(needle) || farm.city.toLowerCase().includes(needle));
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
