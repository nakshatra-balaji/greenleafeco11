import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking } from 'react-native';

import { FarmWalletView } from '@/components/farm-wallet-view';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmWalletData, useFarmWallet } from '@/hooks/use-wallet';

// One farm's wallet, opened from its card on /wallet. `preview` shows the
// loading or error state; the frames keep the farm's name above both.
export default function FarmWalletScreen() {
  const router = useRouter();
  const { id, preview } = useLocalSearchParams<{ id?: string; preview?: string }>();
  const { state, refetch, redeem } = useFarmWallet(id);
  const shown: HomeData<FarmWalletData> =
    preview === 'loading' ? { status: 'loading' } : preview === 'error' ? { status: 'error', message: 'Unable to load this wallet.' } : state;

  function backToWallet() {
    if (router.canGoBack()) router.back();
    else router.replace('/wallet');
  }

  return (
    <FarmWalletView
      state={shown}
      heading={state.status === 'ready' ? state.data.wallet : undefined}
      onBack={backToWallet}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onVolunteer={() => router.navigate('/volunteer')}
      onWallet={() => router.navigate('/wallet')}
      // The farm's directions, phone, or email, in the device's own app.
      onOpenLink={(url) => Linking.openURL(url)}
      // Spends the tokens at once; on a sample farm it changes only the sample in memory.
      onRedeem={redeem}
    />
  );
}
