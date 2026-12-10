// A farm's wallet (Figma community-wallet-farm, -farm-no-rewards, and
// -farm-error, December community design): that farm's balance, its items to
// redeem, and its activity. Presentation only: data comes from
// src/app/(app)/(community)/farm-wallet.tsx through use-wallet.ts.

import { type ReactNode, useRef, useState } from 'react';
import { View } from 'react-native';

import {
  CommunityCard,
  CommunityLoading,
  CommunityMessageCard,
  CommunityMutedText,
  CommunitySection,
  CommunityShell,
  communityNav,
} from '@/components/community-ui';
import { FarmVisitCard } from '@/components/farm-visit-card';
import { RedeemSheet } from '@/components/redeem-sheet';
import { RewardRow } from '@/components/reward-row';
import { HomeSampleLabel } from '@/components/role-home-ui';
import { TokenRow } from '@/components/token-row';
import { WalletHeroCard } from '@/components/wallet-card';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmWallet, type FarmWalletData, type RedeemResult, type RewardItem, WALLET_NOT_FOUND } from '@/hooks/use-wallet';
import { spokenWalletLocation, walletLocation } from '@/utils/wallet';

export interface FarmWalletViewProps {
  state: HomeData<FarmWalletData>;
  /** The farm's name and place while it loads or fails, when they're already known. */
  heading?: Pick<FarmWallet, 'name' | 'city' | 'state'>;
  onBack: () => void;
  onRetry: () => void;
  /** Redeems one item; `requestId` stays the same for each try at one redemption. Undefined leaves every Redeem button off. */
  onRedeem?: (item: RewardItem, requestId: string) => Promise<RedeemResult>;
  onHome: () => void;
  onFarms: () => void;
  onVolunteer: () => void;
  /** Back to the Wallet tab from its bottom bar item. */
  onWallet?: () => void;
  /** Opens the farm's directions, phone, or email link; rejects when the device can't. */
  onOpenLink?: (url: string) => Promise<unknown>;
}

export function FarmWalletView({ state, heading, onBack, onRetry, onRedeem, onHome, onFarms, onVolunteer, onWallet, onOpenLink }: FarmWalletViewProps) {
  const [redeeming, setRedeeming] = useState<RewardItem | null>(null);
  const buttons = useRef<Record<string, View | null>>({});
  const trigger = useRef<View | null>(null);

  const shownHeading = state.status === 'ready' ? state.data.wallet : heading;

  let body: ReactNode;
  switch (state.status) {
    case 'loading':
      body = <CommunityLoading label="Loading this wallet…" />;
      break;
    case 'error':
      // An unknown farm uses this card too (no not-found frame).
      body = (
        <CommunityMessageCard
          alert
          title={state.message === WALLET_NOT_FOUND ? WALLET_NOT_FOUND : 'Couldn’t load this wallet'}
          message="Please try again in a moment."
          action={{ label: 'Retry', onPress: onRetry, tone: 'leaf' }}
        />
      );
      break;
    case 'unavailable':
      body = <CommunityMessageCard title="Not connected yet" message="This wallet will appear here once it’s connected." />;
      break;
    case 'ready': {
      const { wallet, items, activity, visit } = state.data;
      body = (
        <>
          {state.sample && <HomeSampleLabel />}
          <WalletHeroCard wallet={wallet} />
          {visit && <FarmVisitCard title="Where to pick up" visit={visit} onOpenLink={onOpenLink} />}
          <CommunitySection title="Redeem">
            {items.length === 0 ? (
              // TODO(design): community-wallet-farm-no-rewards not yet matched; the earlier wording.
              <CommunityCard muted>
                <CommunityMutedText>Nothing to redeem just yet. Check back for more from this farm.</CommunityMutedText>
              </CommunityCard>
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
          </CommunitySection>
          <CommunitySection title="Activity">
            {activity.length === 0 ? (
              // TODO(design): no frame for a farm with no activity.
              <CommunityMutedText>No activity yet.</CommunityMutedText>
            ) : (
              activity.map((entry) => <TokenRow key={entry.id} entry={entry} />)
            )}
          </CommunitySection>
          {onRedeem && (
            <RedeemSheet
              // As it is now, after any refresh: a new price or Sold out shows in the open sheet.
              item={redeeming && (items.find((item) => item.id === redeeming.id) ?? redeeming)}
              balance={wallet.balance}
              trigger={trigger}
              onConfirm={onRedeem}
              onClose={() => setRedeeming(null)}
            />
          )}
        </>
      );
      break;
    }
  }

  return (
    <CommunityShell
      detail
      onBack={onBack}
      backAccessibilityLabel="Back to wallet"
      title={shownHeading?.name}
      subtitle={shownHeading ? walletLocation(shownHeading) || undefined : undefined}
      subtitleAccessibilityLabel={shownHeading ? spokenWalletLocation(shownHeading) : undefined}
      nav={communityNav('Wallet', { onHome, onFarms, onVolunteer, onWallet })}
    >
      {body}
    </CommunityShell>
  );
}
