import { useLocalSearchParams, useRouter } from 'expo-router';

import { VolunteerTabView } from '@/components/volunteer-tab-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { useVolunteerTab, type VolunteerTabData } from '@/hooks/use-volunteer';

// The community bottom bar's Volunteer destination (GLE-181; plan entry 5.3).
// `farm` and `farmName` narrow it to one farm, from that farm's "See all".
// `preview` shows the loading, empty, or error state, or `preview=sample` the
// frames' labeled samples.
export default function VolunteerScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { preview, farm, farmName } = useLocalSearchParams<{ preview?: string; farm?: string; farmName?: string }>();
  const sample = preview === 'sample';
  const { state, refetch, loadMore } = useVolunteerTab({ sample, farmPublicId: farm || undefined });
  const shown: HomeData<VolunteerTabData> =
    preview === 'loading'
      ? { status: 'loading' }
      : preview === 'error'
        ? { status: 'error', message: 'Unable to load opportunities.' }
        : preview === 'empty' && state.status === 'ready'
          ? { ...state, data: { ...state.data, mine: [], opportunities: [] } }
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
      onOpenOpportunity={(id) => router.push({ pathname: '/opportunity', params: farm ? { id, farm } : { id } })}
      onOpenCurrent={(id) => router.push({ pathname: '/current-opportunity', params: { id } })}
      onLoadMore={loadMore}
      farmName={farm ? farmName || 'this farm' : undefined}
      onShowAllFarms={() => router.setParams({ farm: undefined, farmName: undefined })}
    />
  );
}
