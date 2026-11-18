// The community Wallet tab (Figma community-wallet, -empty, -loading, -error,
// -pressed). One card per farm and no total across farms. Presentation only:
// data comes from src/app/(app)/(community)/wallet.tsx through use-wallet.ts.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { WalletEmptyLeafIcon } from '@/components/icons';
import { HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { VolunteerButton, VolunteerErrorCard } from '@/components/volunteer-ui';
import { WalletCard, WalletCardLoading } from '@/components/wallet-card';
import { type WalletNavProps, walletNav } from '@/components/wallet-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { FarmWallet } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';

export interface WalletViewProps extends Omit<WalletNavProps, 'onWallet'> {
  name: string;
  state: HomeData<FarmWallet[]>;
  onRetry: () => void;
  onOpenFarm?: (farmId: string) => void;
}

export function WalletView({ name, state, onRetry, onOpenFarm, ...nav }: WalletViewProps) {
  const theme = useTheme();
  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = (
        <View accessible accessibilityLabel="Loading your wallet" accessibilityState={{ busy: true }} style={styles.list}>
          <WalletCardLoading />
          <WalletCardLoading />
          <WalletCardLoading />
        </View>
      );
      break;
    case 'error':
      body = <VolunteerErrorCard title="Couldn’t load your wallet" onRetry={onRetry} />;
      break;
    case 'unavailable':
      body = (
        <HomeCard variant="community" style={styles.cardPadding}>
          <HomeMutedText>Your wallet will appear here once it’s connected.</HomeMutedText>
        </HomeCard>
      );
      break;
    case 'ready':
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          {state.data.length === 0 ? (
            <EmptyWallet onFindOpportunities={nav.onVolunteer} />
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
    <HomeShell variant="community" name={name} pageTitle="Wallet" nav={walletNav(nav)}>
      {/* TODO(design): only the empty and loading frames show this line; it's shown in every state. */}
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Tokens you’ve earned by helping.</Text>
      {body}
    </HomeShell>
  );
}

/** Figma community-wallet-empty: the Playful empty state, whose button opens the Volunteer tab. */
function EmptyWallet({ onFindOpportunities }: { onFindOpportunities: () => void }) {
  const theme = useTheme();
  return (
    <HomeCard variant="community" style={styles.empty}>
      <View style={[styles.emblem, { backgroundColor: theme.mist }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.emblemIcon}>
          <WalletEmptyLeafIcon />
        </View>
      </View>
      <Text accessibilityRole="header" style={[Typography.homeTitle, styles.centered, { color: theme.forest }]}>
        Your first tokens start here
      </Text>
      <Text style={[Typography.homeBody, styles.centered, { color: theme.gray2 }]}>Help at a farm to earn tokens for the things it offers.</Text>
      <VolunteerButton label="Find volunteer opportunities" tone="lime" onPress={onFindOpportunities} style={styles.stretch} />
    </HomeCard>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  list: { gap: WalletLayout.listGap },
  empty: { alignItems: 'center', padding: HomeLayout.emptyPadding, gap: HomeLayout.emptyGap },
  emblem: { width: Sizes.queueEmblem, height: Sizes.queueEmblem, borderRadius: Radii.round, alignItems: 'center', justifyContent: 'center' },
  emblemIcon: { width: Sizes.queueEmblemIcon, height: Sizes.queueEmblemIcon },
  centered: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
});
