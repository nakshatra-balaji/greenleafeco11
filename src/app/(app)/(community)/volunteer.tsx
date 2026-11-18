import { useLocalSearchParams, useRouter } from 'expo-router';

import { VolunteerTabView } from '@/components/volunteer-tab-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useVolunteerTab, type VolunteerTabData } from '@/hooks/use-volunteer';

// The community bottom bar's Volunteer destination (GLE-181). `preview` shows
// the loading, empty, or error state, like the discovery previews.
export default function VolunteerScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useVolunteerTab();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const shown: HomeData<VolunteerTabData> =
    preview === 'loading'
      ? { status: 'loading' }
      : preview === 'error'
        ? { status: 'error', message: 'Unable to load opportunities.' }
        : preview === 'empty' && state.status === 'ready'
          ? { ...state, data: { current: null, opportunities: [] } }
          : state;

  return (
    <VolunteerTabView
      name={profile?.name ?? ''}
      state={shown}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onWallet={() => router.navigate('/wallet')}
      onOpenOpportunity={(id) => router.push({ pathname: '/opportunity', params: { id } })}
      onOpenCurrent={() => router.push('/current-opportunity')}
    />
  );
}
