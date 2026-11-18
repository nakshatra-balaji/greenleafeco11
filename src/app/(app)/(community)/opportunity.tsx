import { useLocalSearchParams, useRouter } from 'expo-router';

import { OpportunityPageView } from '@/components/opportunity-detail-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type OpportunityPageData, useOpportunity } from '@/hooks/use-volunteer';

// An opportunity's page (Figma community-volunteer-opportunity), opened from a
// card on /volunteer. The opportunity comes through the route's `id`; an
// unknown one shows the error card. `preview` shows the loading or error state.
export default function OpportunityScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch, signUp } = useOpportunity(id);
  const shown: HomeData<OpportunityPageData> =
    preview === 'loading' ? { status: 'loading' } : preview === 'error' ? { status: 'error', message: 'Unable to load the opportunity.' } : state;

  function backToVolunteer() {
    if (router.canGoBack()) router.back();
    else router.replace('/volunteer');
  }

  return (
    <OpportunityPageView
      name={profile?.name ?? ''}
      state={shown}
      onBack={backToVolunteer}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onWallet={() => router.navigate('/wallet')}
      onVolunteer={() => router.navigate('/volunteer')}
      // Sample state only. TODO(design): no success frame; ui-spec §8 returns to
      // the list, where the new current card keeps the change visible (no toast yet).
      onSignUp={
        signUp &&
        (() => {
          signUp();
          router.navigate('/volunteer');
        })
      }
    />
  );
}
