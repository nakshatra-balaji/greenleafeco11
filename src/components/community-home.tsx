import { useRouter } from 'expo-router';

import { CommunityHomeView } from '@/components/community-home-view';
import { useAuth } from '@/hooks/use-auth';
import { useCommunityHomeData } from '@/hooks/use-role-home-data';
import { useSignOut } from '@/hooks/use-sign-out';

export function CommunityHome() {
  const router = useRouter();
  const { profile } = useAuth();
  const state = useCommunityHomeData();
  const { signingOut, error, signOut } = useSignOut();

  return (
    <CommunityHomeView
      name={profile?.name ?? ''}
      state={state}
      onVerifyBadge={() => router.push('/verify-badge')}
      onOpenFarms={() => router.navigate('/farms')}
      onEditProfile={() => router.push('/community-profile')}
      // TODO: the opportunity list isn't built yet.
      onFindOpportunities={undefined}
      signOut={{ signingOut, error, onSignOut: () => void signOut() }}
    />
  );
}
