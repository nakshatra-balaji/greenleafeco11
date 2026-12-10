import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking } from 'react-native';

import { CurrentOpportunityView } from '@/components/opportunity-detail-view';
import { isSampleId } from '@/constants/volunteer-samples';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type CurrentOpportunity, useCurrentOpportunity } from '@/hooks/use-volunteer';

// One of the member's signups (Figma community-volunteer-current, -today,
// -completed), opened from its card on /volunteer. The signup comes through
// the route's `id`. `preview` shows the loading or error state.
export default function CurrentOpportunityScreen() {
  const router = useRouter();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch, cancel, message, cancelling } = useCurrentOpportunity(id);
  const shown: HomeData<CurrentOpportunity> =
    preview === 'loading' ? { status: 'loading' } : preview === 'error' ? { status: 'error', message: 'Unable to load your opportunity.' } : state;

  function backToVolunteer() {
    if (router.canGoBack()) router.back();
    else router.replace('/volunteer');
  }

  return (
    <CurrentOpportunityView
      state={shown}
      message={message}
      busy={cancelling}
      onBack={backToVolunteer}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onWallet={() => router.navigate('/wallet')}
      onVolunteer={() => router.navigate('/volunteer')}
      // The farm's directions, phone, or email, in the device's own app.
      onOpenLink={(url) => Linking.openURL(url)}
      // Cancelling returns to the Volunteer tab, where the card is gone.
      onCancel={
        cancel &&
        (() => {
          void cancel().then((done) => {
            if (!done) return;
            if (isSampleId(id)) router.navigate({ pathname: '/volunteer', params: { preview: 'sample' } });
            else router.navigate('/volunteer');
          });
        })
      }
    />
  );
}
