import { useLocalSearchParams, useRouter } from 'expo-router';

import { FarmDiscoveryView } from '@/components/farm-discovery-view';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { useAuth } from '@/hooks/use-auth';
import { type FarmDiscoveryData, useFarmDiscovery } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';

// Farm discovery (GLE-157), the community bottom bar's Farms destination.
// `preview` shows the loading, empty, or error state, like the GLE-138
// previews, or `preview=sample` the frames' labeled sample farms.
export default function FarmsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { state, refetch } = useFarmDiscovery();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const shown: HomeData<FarmDiscoveryData> =
    preview === 'loading'
      ? { status: 'loading' }
      : preview === 'error'
        ? { status: 'error', message: 'Unable to load farms.' }
        : preview === 'sample' && SHOW_SAMPLE_HOME_DATA
          ? { status: 'ready', data: { farms: sampleDiscoveryFarms() }, sample: true }
          : preview === 'empty' && state.status === 'ready'
            ? { ...state, data: { farms: [] } }
            : state;

  return (
    <FarmDiscoveryView
      name={profile?.name ?? ''}
      state={shown}
      onRefetch={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onVolunteer={() => router.navigate('/volunteer')}
      onWallet={() => router.navigate('/wallet')}
      // Cards and map pins open the farm's page (Figma community-farm-detail).
      onOpenFarm={(id) => router.push({ pathname: '/farm-detail', params: { id } })}
    />
  );
}
