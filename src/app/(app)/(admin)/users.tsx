import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { AdminUsersView } from '@/components/admin-users-view';
import { useAdminUsers } from '@/hooks/use-admin-users';
import { setReviewerAccess, type AdminUser, type UserStatus } from '@/services/admin-service';
import { revokeInvitation, sendInvitation } from '@/services/invitation-service';
import { userActionNotice, type UserActionKey } from '@/utils/admin-users';

const STATUSES: UserStatus[] = ['active', 'disabled', 'invited', 'invitation_expired', 'revoked'];

// The administrator's Users tab (admin and volunteering plan entries 8.2 and
// 8.5): every account and open invitation, and the ••• menu's actions. A farm
// account's menu also opens its badges (entry 9.2).
// `status` starts it filtered, as the admin home's "invites not accepted" does.
export default function AdminUsersScreen() {
  const router = useRouter();
  const { status: startStatus } = useLocalSearchParams<{ status?: string }>();
  const initialStatus = STATUSES.find((status) => status === startStatus);
  const { filters, state, setRole, setStatus, setQuery, reload, loadMore } = useAdminUsers(initialStatus);
  const [notice, setNotice] = useState<string | null>(null);

  async function act(user: AdminUser, action: UserActionKey) {
    let released = 0;
    switch (action) {
      case 'resend':
        // Re-sent by email, to the name and role it had (decided 2026-11-15).
        // Inviting again from + Invite user offers a link instead.
        await sendInvitation({ email: user.email, name: user.personName, role: user.role === 'admin' ? 'admin' : 'reviewer', delivery: 'email' });
        break;
      case 'revoke':
        if (!user.invitationId) return;
        await revokeInvitation(user.invitationId);
        break;
      case 'access_off':
      case 'access_on':
        if (!user.profileId) return;
        released = (await setReviewerAccess(user.profileId, action === 'access_on')).releasedReviews;
        break;
    }
    setNotice(userActionNotice(action, user, released));
    reload();
  }

  return (
    <AdminUsersView
      filters={filters}
      state={state}
      notice={notice}
      onDismissNotice={() => setNotice(null)}
      onRoleChange={setRole}
      onStatusChange={setStatus}
      onQueryChange={setQuery}
      onRetry={reload}
      onLoadMore={loadMore}
      onInvite={() => router.push('/invite')}
      onAction={act}
      onOpenBadges={(user) => {
        if (user.farmId) router.push({ pathname: '/admin-farm-badges', params: { farm: user.farmId, name: user.name } });
      }}
      onHome={() => router.replace('/home')}
      onCriteria={() => router.replace('/criteria')}
      onAuditLog={() => router.replace('/audit')}
      onMore={() => router.replace('/admin-more')}
    />
  );
}
