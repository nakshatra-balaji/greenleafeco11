import { useRouter } from 'expo-router';

import { AdminHomeView } from '@/components/admin-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useAdminHomeData, useAdminRecentActivity } from '@/hooks/use-role-home-data';
import { useFarmsAwaitingApproval } from '@/hooks/use-farms-awaiting-approval';

export function AdminHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const { queue } = useFarmsAwaitingApproval();
  const state = useAdminHomeData();
  const recentActivity = useAdminRecentActivity();

  return (
    <AdminHomeView
      name={profile?.name ?? ''}
      state={state}
      farmApproval={{ queue, onPress: () => router.push('/farm-approvals') }}
      recentActivity={recentActivity}
      onInviteUser={() => router.push('/invite')}
      onManageCriteria={() => router.push('/criteria')}
      onOpenAuditLog={() => router.push('/audit')}
      onOpenUsers={() => router.push('/users')}
      onOpenInvites={() => router.push({ pathname: '/users', params: { status: 'invited' } })}
      onOpenMore={() => router.push('/admin-more')}
    />
  );
}
