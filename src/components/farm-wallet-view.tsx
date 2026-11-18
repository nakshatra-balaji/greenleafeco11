// A farm's wallet (Figma community-wallet-farm, -farm-no-rewards, -farm-loading,
// -farm-error, -redeem-sheet, -redeem-success): that farm's balance, its items
// to redeem, and its activity. Presentation only: data comes from
// src/app/(app)/(community)/farm-wallet.tsx through use-wallet.ts.

import { type ReactNode, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RedeemSheet } from '@/components/redeem-sheet';
import { RewardRow, RewardRowLoading } from '@/components/reward-row';
import { HomeCard, HomeMutedText, HomeSampleLabel, HomeShell } from '@/components/role-home-ui';
import { TokenRow } from '@/components/token-row';
import { VolunteerBackButton, VolunteerErrorCard } from '@/components/volunteer-ui';
import { WalletCardLoading, WalletHeaderCard } from '@/components/wallet-card';
import { type WalletNavProps, walletNav, WalletSection } from '@/components/wallet-ui';
import { HomeLayout, Radii, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmWallet, type FarmWalletData, type RewardItem, WALLET_NOT_FOUND } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';
import { walletLocation } from '@/utils/wallet';

export interface FarmWalletViewProps extends WalletNavProps {
  name: string;
  state: HomeData<FarmWalletData>;
  /** The farm's name and place while it loads or fails, when they're already known (the frames show them). */
  heading?: Pick<FarmWallet, 'name' | 'city' | 'state'>;
  onBack: () => void;
  onRetry: () => void;
  /** Redeems one item. Undefined in production builds, which leaves every Redeem button disabled. */
  onRedeem?: (itemId: string) => boolean;
}

export function FarmWalletView({ name, state, heading, onBack, onRetry, onRedeem, ...nav }: FarmWalletViewProps) {
  const theme = useTheme();
  const [redeeming, setRedeeming] = useState<RewardItem | null>(null);
  const buttons = useRef<Record<string, View | null>>({});
  const trigger = useRef<View | null>(null);

  const ready = state.status === 'ready' ? state.data : null;
  const shownHeading = ready?.wallet ?? heading;

  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = (
        <View accessible accessibilityLabel="Loading this wallet" accessibilityState={{ busy: true }} style={styles.sections}>
          <WalletCardLoading />
          <WalletSection title="Redeem">
            <RewardRowLoading />
            <RewardRowLoading />
            <RewardRowLoading />
          </WalletSection>
          <WalletSection title="Activity">
            {[0, 1, 2].map((key) => (
              <View key={key} style={[styles.activitySkeleton, { backgroundColor: theme.mist }]} />
            ))}
          </WalletSection>
        </View>
      );
      break;
    case 'error':
      // An unknown farm uses this card too (no not-found frame).
      body = <VolunteerErrorCard title={state.message === WALLET_NOT_FOUND ? WALLET_NOT_FOUND : 'Couldn’t load this wallet'} onRetry={onRetry} />;
      break;
    case 'unavailable':
      body = (
        <HomeCard variant="community" style={styles.cardPadding}>
          <HomeMutedText>This wallet will appear here once it’s connected.</HomeMutedText>
        </HomeCard>
      );
      break;
    case 'ready': {
      const { wallet, items, activity } = state.data;
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          <View style={styles.sections}>
            <WalletHeaderCard wallet={wallet} />
            {/* A real farm has no items yet: exchanges aren't in the app (plan, Later volunteering work). */}
            {items && <WalletSection title="Redeem">
              {items.length === 0 ? (
                <View style={[styles.noRewards, { backgroundColor: theme.mist }]}>
                  <Text style={[Typography.homeSmall, { color: theme.forest }]}>Nothing to redeem just yet. Check back for more from this farm.</Text>
                </View>
              ) : (
                items.map((item) => (
                  <RewardRow
                    key={item.id}
                    ref={(node) => {
                      buttons.current[item.id] = node;
                    }}
                    item={item}
                    balance={wallet.balance}
                    onRedeem={
                      onRedeem &&
                      ((chosen) => {
                        trigger.current = buttons.current[chosen.id] ?? null;
                        setRedeeming(chosen);
                      })
                    }
                  />
                ))
              )}
            </WalletSection>}
            <WalletSection title="Activity">
              {activity.length === 0 ? (
                // TODO(design): no frame for a farm with no activity; ui-spec §8's muted line.
                <HomeMutedText>No activity yet.</HomeMutedText>
              ) : (
                activity.map((entry) => <TokenRow key={entry.id} entry={entry} />)
              )}
            </WalletSection>
          </View>
          {onRedeem && (
            <RedeemSheet
              item={redeeming}
              balance={wallet.balance}
              trigger={trigger}
              onConfirm={(item) => onRedeem(item.id)}
              onClose={() => setRedeeming(null)}
            />
          )}
        </>
      );
      break;
    }
  }

  return (
    // TODO(design): the farm frames show only the brand in the app bar; "Wallet" is shown as the page title, as the volunteer pages do.
    <HomeShell variant="community" name={name} pageTitle="Wallet" nav={walletNav(nav)}>
      <VolunteerBackButton label="Back to wallet" onPress={onBack} />
      {shownHeading && (
        <View style={styles.identity}>
          <Text accessibilityRole="header" style={[Typography.heading4, { color: theme.forest }]}>
            {shownHeading.name}
          </Text>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{walletLocation(shownHeading)}</Text>
        </View>
      )}
      {body}
    </HomeShell>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.cardPadding },
  identity: { gap: WalletLayout.textGap },
  sections: { gap: HomeLayout.sectionGap },
  noRewards: { padding: WalletLayout.noRewardsPadding, borderRadius: Radii.homeCommunity },
  activitySkeleton: { height: WalletLayout.skeletonActivityHeight, borderRadius: Radii.round },
});
