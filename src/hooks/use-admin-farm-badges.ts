import { useCallback } from 'react';

import { useFocusedLoad } from '@/hooks/use-focused-load';
import { listBadgeStatusHistory, listFarmBadges, type AdminFarmBadge, type BadgeStatusChange } from '@/services/admin-service';

export interface AdminFarmBadgeEntry extends AdminFarmBadge {
  /** Its manual status changes, newest first. */
  history: BadgeStatusChange[];
}

/**
 * A farm's badges for an administrator, each with its history (entry 9.2).
 * Only an expired or revoked badge can have changes, so a valid one isn't
 * asked about.
 */
export function useAdminFarmBadges(farmId: string) {
  const load = useCallback(async (): Promise<AdminFarmBadgeEntry[]> => {
    const badges = await listFarmBadges(farmId);
    const histories = await Promise.all(
      badges.map((badge) => (badge.status === 'valid' ? Promise.resolve([]) : listBadgeStatusHistory(badge.publicId))),
    );
    return badges.map((badge, index) => ({ ...badge, history: histories[index] }));
  }, [farmId]);

  const { state, reload } = useFocusedLoad(load, 'This farm’s badges couldn’t be loaded. Please try again.');
  return { state, reload };
}
