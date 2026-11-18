import type { AdminUser, UserRole, UserStatus } from '@/services/admin-service';

// Wording and rules for the administrator's Users tab (admin and volunteering
// plan entries 8.2 and 8.5; Figma admin-user-management).

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  farm: 'Farm',
  community_member: 'Community member',
  reviewer: 'Reviewer',
  admin: 'Admin',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Active',
  disabled: 'Disabled',
  invited: 'Invited',
  invitation_expired: 'Invitation expired',
  revoked: 'Revoked',
};

export const USER_ROLE_OPTIONS: { value: UserRole | 'all'; label: string }[] = [
  { value: 'all', label: 'All roles' },
  ...(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((role) => ({ value: role, label: USER_ROLE_LABELS[role] })),
];

export const USER_STATUS_OPTIONS: { value: UserStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  ...(Object.keys(USER_STATUS_LABELS) as UserStatus[]).map((status) => ({ value: status, label: USER_STATUS_LABELS[status] })),
];

/** The actions that call a service. */
export type UserActionKey = 'resend' | 'revoke' | 'access_off' | 'access_on';
/** And `badges`, which opens the farm's badges instead (entry 9.2). */
export type UserMenuKey = UserActionKey | 'badges';

export interface UserAction {
  key: UserMenuKey;
  label: string;
  /** Asked before acting; re-sending needs no confirm step. */
  confirm: { title: string; body: string; button: string } | null;
}

/**
 * The `•••` menu's actions for a user (decided 2026-11-17): re-send an
 * expired or revoked invitation; revoke a pending one; turn an accepted
 * reviewer's reviewing off, or back on; and open a farm account's badges,
 * once it has a farm (entry 9.2, 2026-11-18). Everyone else has none.
 */
export function userActions(user: AdminUser): UserAction[] {
  const actions: UserAction[] = [];
  if (user.role === 'farm' && user.farmId) {
    actions.push({ key: 'badges', label: 'View badges', confirm: null });
  }
  const invitable = user.role === 'reviewer' || user.role === 'admin';
  if (invitable && (user.status === 'invitation_expired' || user.status === 'revoked')) {
    actions.push({ key: 'resend', label: 'Re-send invitation', confirm: null });
  }
  if (user.status === 'invited' && user.invitationId) {
    actions.push({
      key: 'revoke',
      label: 'Revoke invitation',
      confirm: {
        title: 'Revoke invitation?',
        body: `${user.name}'s invitation link will stop working, and they won't get the ${USER_ROLE_LABELS[user.role].toLowerCase()} role. The invitation stays listed as revoked, and you can invite this email again.`,
        button: 'Revoke invitation',
      },
    });
  }
  if (user.role === 'reviewer' && user.status === 'active' && user.profileId) {
    actions.push({
      key: 'access_off',
      label: 'Turn off reviewing',
      confirm: {
        title: 'Turn off reviewing?',
        body: `${user.name} can still sign in, but can't review evidence or see submissions. Reviews they have in progress go back to the queue. You can turn reviewing back on at any time.`,
        button: 'Turn off reviewing',
      },
    });
  }
  if (user.status === 'disabled' && user.profileId) {
    actions.push({
      key: 'access_on',
      label: 'Turn on reviewing',
      confirm: {
        title: 'Turn on reviewing?',
        body: `${user.name} will be able to review evidence and see submissions again.`,
        button: 'Turn on reviewing',
      },
    });
  }
  return actions;
}

/** What the tab says once an action has worked. */
export function userActionNotice(action: UserActionKey, user: AdminUser, releasedReviews = 0): string {
  switch (action) {
    case 'resend':
      return `Invitation re-sent to ${user.email}.`;
    case 'revoke':
      return `${user.name}'s invitation was revoked.`;
    case 'access_off':
      return releasedReviews > 0
        ? `Reviewing turned off for ${user.name}. ${releasedReviews === 1 ? '1 review' : `${releasedReviews} reviews`} went back to the queue.`
        : `Reviewing turned off for ${user.name}.`;
    case 'access_on':
      return `Reviewing turned on for ${user.name}.`;
  }
}
