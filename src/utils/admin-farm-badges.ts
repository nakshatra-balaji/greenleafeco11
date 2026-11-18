import type { AdminFarmBadge, BadgeStatusChange } from '@/services/admin-service';
import { formatLongDate } from '@/utils/home-format';

// Wording and rules for an administrator's view of a farm's badges, opened
// from the Users tab (admin and volunteering plan entry 9.2; iteration plan
// 4C). Not designed: TODO(design).

/** The reason box's limit. The database only requires a reason. */
export const MAX_BADGE_REASON_LENGTH = 500;

export const BADGE_STATUS_LABELS: Record<AdminFarmBadge['status'], string> = {
  valid: 'Valid',
  expired: 'Expired',
  revoked: 'Revoked',
};

export type BadgeActionKey = 'expire' | 'revoke';

export interface BadgeAction {
  key: BadgeActionKey;
  label: string;
  title: string;
  body: string;
  button: string;
}

/**
 * What an administrator can do to a badge, as the database allows: expire a
 * valid one early, or revoke a valid or expired one. A revoked badge has
 * nothing left to do.
 */
export function badgeActions(badge: AdminFarmBadge): BadgeAction[] {
  if (badge.status === 'revoked') return [];
  const after = 'The farm must submit evidence again to earn it back, and this can’t be undone. Your reason is kept in the badge’s history.';
  const actions: BadgeAction[] = [];
  if (badge.status === 'valid') {
    actions.push({
      key: 'expire',
      label: 'Expire early',
      title: 'Expire this badge early?',
      body: `The ${badge.badgeType} badge will verify as expired from now. ${after}`,
      button: 'Expire early',
    });
  }
  actions.push({
    key: 'revoke',
    label: 'Revoke badge',
    title: 'Revoke this badge?',
    body: `The ${badge.badgeType} badge will verify as revoked from now. ${after}`,
    button: 'Revoke badge',
  });
  return actions;
}

/** What the page says once a change has worked. */
export function badgeActionNotice(action: BadgeActionKey, badge: AdminFarmBadge): string {
  return action === 'expire' ? `The ${badge.badgeType} badge was expired early.` : `The ${badge.badgeType} badge was revoked.`;
}

/** "Issued Oct 8, 2026 · Expires Oct 8, 2027", or when it expired or was revoked. */
export function badgeDates(badge: AdminFarmBadge): string {
  const issued = `Issued ${formatLongDate(badge.grantedAt)}`;
  if (badge.status === 'revoked' && badge.revokedAt) return `${issued} · Revoked ${formatLongDate(badge.revokedAt)}`;
  if (badge.status === 'expired') return `${issued} · Expired ${formatLongDate(badge.expiresAt)}`;
  return `${issued} · Expires ${formatLongDate(badge.expiresAt)}`;
}

/** "Revoked · Nov 18, 2026 · by James Carter". A revocation from before the history was kept has no name. */
export function historyHeading(change: BadgeStatusChange): string {
  const what = change.to === 'revoked' ? 'Revoked' : 'Expired early';
  return `${what} · ${formatLongDate(change.effectiveAt)} · by ${change.changedBy ?? 'an administrator'}`;
}
