import { useLocalSearchParams, useRouter } from 'expo-router';

import { CurrentOpportunityView } from '@/components/opportunity-detail-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type CurrentOpportunity, useCurrentOpportunity } from '@/hooks/use-volunteer';

// The member's current opportunity (Figma community-volunteer-current, -today,
// -completed), opened from "Your current opportunity" on /volunteer. There's
// one at a time, so it takes no id. `preview` shows the loading or error state.
export default function CurrentOpportunityScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const { state, refetch, cancel } = useCurrentOpportunity();
  const shown: HomeData<CurrentOpportunity> =
    preview === 'loading' ? { status: 'loading' } : preview === 'error' ? { status: 'error', message: 'Unable to load your opportunity.' } : state;

  function backToVolunteer() {
    if (router.canGoBack()) router.back();
    else router.replace('/volunteer');
  }

  return (
    <CurrentOpportunityView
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
      // Sample state only: cancelling returns to the Volunteer tab, with no current card.
      onCancel={
        cancel &&
        (() => {
          router.navigate('/volunteer');
          cancel();
        })
      }
    />
  );
}
