import { useLocalSearchParams, useRouter } from 'expo-router';

import { FarmDetailView } from '@/components/farm-detail-view';
import { useAuth } from '@/hooks/use-auth';
import { type FarmDetail, useFarmDetail } from '@/hooks/use-farm-detail';
import type { HomeData } from '@/hooks/use-role-home-data';

// A farm's page (Figma community-farm-detail), opened from a farm card or map
// pin on /farms. The farm comes through the route's `id`; `preview` shows the
// loading or error state, like the discovery previews.
export default function FarmDetailScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch } = useFarmDetail(id);
  const shown: HomeData<FarmDetail> =
    preview === 'loading' ? { status: 'loading' } : preview === 'error' ? { status: 'error', message: 'Unable to load the farm.' } : state;

  function backToFarms() {
    if (router.canGoBack()) router.back();
    else router.replace('/farms');
  }

  return (
    <FarmDetailView
      name={profile?.name ?? ''}
      state={shown}
      onBack={backToFarms}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onVolunteer={() => router.navigate('/volunteer')}
      onWallet={() => router.navigate('/wallet')}
      // A real badge opens already looked up. The samples' made-up IDs aren't
      // badge IDs, so a sample badge opens Verify a badge empty.
      onVerifyBadge={(badgeId) =>
        shown.status === 'ready' && shown.sample
          ? router.push('/verify-badge')
          : router.push({ pathname: '/verify-badge', params: { id: badgeId } })}
      // A real row opens its opportunity, looked up among this farm's. The
      // samples' rows aren't real opportunities, so they stay disabled.
      onOpenOpportunity={
        shown.status === 'ready' && !shown.sample && id
          ? (opportunityId) => router.push({ pathname: '/opportunity', params: { id: opportunityId, farm: id } })
          : undefined
      }
      // The Volunteer tab, narrowed to this farm; a sample farm opens the samples.
      onSeeAllOpportunities={() =>
        shown.status === 'ready' && !shown.sample && id
          ? router.navigate({ pathname: '/volunteer', params: { farm: id, farmName: shown.data.name } })
          : router.navigate({ pathname: '/volunteer', params: { preview: 'sample' } })}
    />
  );
}
