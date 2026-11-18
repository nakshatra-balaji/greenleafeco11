// A reward row (Figma community-wallet-farm "Reward row": Available, Not enough
// tokens, Sold out, Loading): one of a farm's items, priced in that farm's tokens.

import { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SkeletonBar } from '@/components/volunteer-ui';
import { TokenPill } from '@/components/wallet-ui';
import { Radii, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { RewardItem } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';
import { moreTokens, rewardState, tokenCount } from '@/utils/wallet';

export interface RewardRowProps {
  item: RewardItem;
  /** This farm's balance. */
  balance: number;
  /** Opens the redeem sheet. Undefined in production builds, which leaves an available item's button disabled. */
  onRedeem?: (item: RewardItem) => void;
}

export const RewardRow = forwardRef<View, RewardRowProps>(function RewardRow({ item, balance, onRedeem }, ref) {
  const theme = useTheme();
  const reward = rewardState(balance, item);

  let action;
  switch (reward.kind) {
    case 'available':
      action = (
        <RedeemButton
          ref={ref}
          accessibilityLabel={onRedeem ? `Redeem ${item.name}, ${tokenCount(item.cost)}` : `Redeem ${item.name}, not connected yet`}
          onPress={onRedeem && (() => onRedeem(item))}
        />
      );
      break;
    case 'short':
      action = (
        <View style={styles.shortAction}>
          <RedeemButton accessibilityLabel={`Redeem ${item.name}, need ${moreTokens(reward.need)}`} />
          <Text style={[Typography.homeCaption, { color: theme.gray2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            Need {reward.need} more
          </Text>
        </View>
      );
      break;
    case 'sold_out':
      // A chip, not a button: there's nothing to press.
      action = (
        <View accessible accessibilityLabel={`${item.name} is sold out`} style={[styles.soldOut, { borderColor: theme.accent }]}>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Sold out</Text>
        </View>
      );
      break;
  }

  return (
    <View style={[styles.row, { backgroundColor: theme.white }]}>
      <View style={styles.text}>
        <Text style={[Typography.homeTitle, { color: theme.forest }]}>{item.name}</Text>
        <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{item.description}</Text>
      </View>
      <View style={styles.footer}>
        <TokenPill amount={String(item.cost)} accessibilityLabel={`Costs ${tokenCount(item.cost)}`} style={styles.cost} />
        {action}
      </View>
    </View>
  );
});

/**
 * The row's Lime Redeem pill. Disabled without `onPress`: ui-spec §3.1's gray-5
 * fill. TODO(design): the frame's disabled button is white with a Lime outline
 * (about 1.1:1 on white), replaced here by the §3.1 disabled style.
 */
const RedeemButton = forwardRef<View, { accessibilityLabel: string; onPress?: () => void }>(function RedeemButton(
  { accessibilityLabel, onPress },
  ref,
) {
  const theme = useTheme();
  const disabled = !onPress;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: disabled ? theme.gray5 : theme.accent, opacity: pressed && !disabled ? 0.8 : 1 },
      ]}
    >
      <Text style={[Typography.homeSmall, { color: disabled ? theme.gray2 : theme.forest }]}>Redeem</Text>
    </Pressable>
  );
});

export function RewardRowLoading() {
  const theme = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: theme.white }]}>
      <View style={styles.text}>
        <SkeletonBar width={WalletLayout.skeletonItem} height={WalletLayout.skeletonNameHeight} />
        <SkeletonBar width={WalletLayout.skeletonDescription} height={WalletLayout.skeletonLocationHeight} />
      </View>
      <View style={styles.footer}>
        <SkeletonBar width={WalletLayout.skeletonPill} height={WalletLayout.pillHeight} />
        <SkeletonBar width={WalletLayout.skeletonPill} height={WalletLayout.pillHeight} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: WalletLayout.rowMinHeight,
    padding: WalletLayout.rowPadding,
    gap: WalletLayout.rowGap,
    justifyContent: 'space-between',
    borderRadius: Radii.homeCommunity,
  },
  text: { gap: WalletLayout.textGap },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: WalletLayout.textGap },
  cost: { width: WalletLayout.costPillWidth },
  shortAction: { alignItems: 'center', gap: WalletLayout.textGap },
  button: {
    width: WalletLayout.redeemButtonWidth,
    height: WalletLayout.redeemButtonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.round,
  },
  soldOut: {
    height: WalletLayout.pillHeight,
    paddingHorizontal: WalletLayout.soldOutPaddingX,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: WalletLayout.cardBorder,
    borderRadius: Radii.round,
  },
});
