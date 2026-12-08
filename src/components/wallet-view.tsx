// The community Wallet tab (Figma community-wallet, -empty, and -error,
// December community design). One card per farm and no total across farms.
// Presentation only: data comes from src/app/(app)/(community)/wallet.tsx
// through use-wallet.ts.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CommunityLoading, CommunityMessageCard, CommunityShell, communityNav } from '@/components/community-ui';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { WalletCard } from '@/components/wallet-card';
import { CommunityLayout } from '@/constants/community-theme';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { FarmWallet } from '@/hooks/use-wallet';

export interface WalletViewProps {
  state: HomeData<FarmWallet[]>;
  onRetry: () => void;
  onOpenFarm?: (farmId: string) => void;
  onHome: () => void;
  onFarms: () => void;
  /** The Volunteer item, and the empty wallet's button. */
  onVolunteer: () => void;
}

export function WalletView({ state, onRetry, onOpenFarm, onHome, onFarms, onVolunteer }: WalletViewProps) {
  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = <CommunityLoading label="Loading your wallet…" />;
      break;
    case 'error':
      body = (
        <CommunityMessageCard
          alert
          title="Couldn’t load your wallet"
          message="Please try again in a moment."
          action={{ label: 'Retry', onPress: onRetry, tone: 'leaf' }}
        />
      );
      break;
    case 'unavailable':
      body = <CommunityMessageCard title="Not connected yet" message="Your wallet will appear here once it’s connected." />;
      break;
    case 'ready':
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {state.data.length === 0 ? (
            // Figma community-wallet-empty.
            <CommunityMessageCard
              title="Your first tokens start here"
              message="Help at a farm to earn tokens for the things it offers."
              action={{ label: 'Find volunteer opportunities', onPress: onVolunteer, tone: 'leaf' }}
            />
          ) : (
            <View style={styles.list}>
              {state.data.map((wallet) => (
                <WalletCard key={wallet.farmId} wallet={wallet} onOpen={onOpenFarm} />
              ))}
            </View>
          )}
        </>
      );
      break;
  }

  return (
    <CommunityShell title="Wallet" nav={communityNav('Wallet', { onHome, onFarms, onVolunteer })}>
      {body}
    </CommunityShell>
  );
}

const styles = StyleSheet.create({
  list: { gap: CommunityLayout.sectionGap },
});
