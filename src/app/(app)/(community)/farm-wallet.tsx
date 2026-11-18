import { useLocalSearchParams, useRouter } from 'expo-router';

import { FarmWalletView } from '@/components/farm-wallet-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmWalletData, useFarmWallet } from '@/hooks/use-wallet';

// One farm's wallet, opened from its card on /wallet. `preview` shows the
// loading or error state; the frames keep the farm's name above both.
export default function FarmWalletScreen() {
  const router = useRouter();
  const { profile } = useAuth();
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
      name={profile?.name ?? ''}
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
      // Sample state only: redeeming lowers this farm's balance in memory.
      onRedeem={redeem}
    />
  );
}
