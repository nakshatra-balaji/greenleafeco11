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
      // TODO: the opportunity page (GLE-181) reads only its sample opportunities,
      // so a real one would open as not found. The rows open it once
      // use-volunteer.ts reads the volunteer service.
      onOpenOpportunity={undefined}
      // The Volunteer tab doesn't filter by farm yet, so this opens the whole list.
      onSeeAllOpportunities={() => router.navigate('/volunteer')}
    />
  );
}
