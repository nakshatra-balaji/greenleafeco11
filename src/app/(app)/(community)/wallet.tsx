import { useLocalSearchParams, useRouter } from 'expo-router';

import { WalletView } from '@/components/wallet-view';
import { useAuth } from '@/hooks/use-auth';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmWallet, useWallet } from '@/hooks/use-wallet';

// The community bottom bar's Wallet destination (plan entry 6.3). `preview`
// shows the loading, empty, or error state, like the volunteer previews, or
// `preview=sample` the frames' labeled samples.
export default function WalletScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const { state, refetch } = useWallet({ sample: preview === 'sample' });
  const shown: HomeData<FarmWallet[]> =
    preview === 'loading'
      ? { status: 'loading' }
      : preview === 'error'
        ? { status: 'error', message: 'Unable to load your wallet.' }
        : preview === 'empty' && state.status === 'ready'
          ? { ...state, data: [] }
          : state;

  return (
    <WalletView
      name={profile?.name ?? ''}
      state={shown}
      onRetry={() => {
        router.setParams({ preview: undefined });
        refetch();
      }}
      onHome={() => router.navigate('/home')}
      onFarms={() => router.navigate('/farms')}
      onVolunteer={() => router.navigate('/volunteer')}
      onOpenFarm={(id) => router.push({ pathname: '/farm-wallet', params: { id } })}
    />
  );
}
