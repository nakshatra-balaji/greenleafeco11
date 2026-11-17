import { useRouter } from 'expo-router';

import { AdminHomeView } from '@/components/admin-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useAdminHomeData, useAdminRecentActivity } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';

export function AdminHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const state = useAdminHomeData();
  const recentActivity = useAdminRecentActivity();
  const { signingOut, error, signOut } = useSignOut();

  return (
    <AdminHomeView
      name={profile?.name ?? ''}
      state={state}
      recentActivity={recentActivity}
      onInviteUser={() => router.push('/invite')}
      onManageCriteria={() => router.push('/criteria')}
      onOpenAuditLog={() => router.push('/audit')}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
