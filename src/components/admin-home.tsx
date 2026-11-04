import { useRouter } from 'expo-router';

import { AdminHomeView } from '@/components/admin-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useAdminHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';

export function AdminHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const state = useAdminHomeData();
  const { signingOut, error, signOut } = useSignOut();

  return (
    <AdminHomeView
      name={profile?.name ?? ''}
      state={state}
      onInviteUser={() => router.push('/invite')}
      // TODO: criteria management and the audit log screen aren't built yet.
      onManageCriteria={undefined}
      onOpenAuditLog={undefined}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
