import { useLocalSearchParams, useRouter } from 'expo-router';

import { OpportunityPageView } from '@/components/opportunity-detail-view';
import { isSampleId } from '@/constants/volunteer-samples';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type OpportunityPageData, useOpportunity } from '@/hooks/use-volunteer';

// An opportunity's page (Figma community-volunteer-opportunity), opened from a
// card on /volunteer or a row on a farm's page. The opportunity comes through
// the route's `id`, and `farm`, from a farm's page, narrows the search to it;
// an unknown one shows the error card. `preview` shows the loading or error state.
export default function OpportunityScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { id, farm, preview } = useLocalSearchParams<{ id?: string; farm?: string; preview?: string }>();
  const { state, refetch, signUp, message, signingUp } = useOpportunity(id, { farmPublicId: farm || undefined });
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
      message={message}
      busy={signingUp}
      onBack={backToVolunteer}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onVolunteer={() => router.navigate('/volunteer')}
      onWallet={() => router.navigate('/wallet')}
      // TODO(design): no success frame; ui-spec §8 returns to the list, where
      // the new signup's card keeps the change visible (no toast yet).
      onSignUp={
        signUp &&
        (() => {
          void signUp().then((done) => {
            if (!done) return;
            if (isSampleId(id)) router.navigate({ pathname: '/volunteer', params: { preview: 'sample' } });
            else router.navigate('/volunteer');
          });
        })
      }
    />
  );
}
