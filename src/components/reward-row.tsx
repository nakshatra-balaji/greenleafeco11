// A redeem card (Figma community-wallet-farm "Redeem Card", December community
// design): one of a farm's items, priced in that farm's tokens, with a
// full-width "Redeem for N tokens" button. Short of tokens or sold out, the
// button is off and a line under it says why.

import { forwardRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { RewardItem } from '@/hooks/use-wallet';
import { moreTokens, rewardState, tokenCount } from '@/utils/wallet';

export interface RewardRowProps {
  item: RewardItem;
  /** This farm's balance. */
  balance: number;
  /** Opens the redeem sheet. Undefined in production builds, which leaves an available item's button disabled. */
  onRedeem?: (item: RewardItem) => void;
}

export const RewardRow = forwardRef<View, RewardRowProps>(function RewardRow({ item, balance, onRedeem }, ref) {
  const reward = rewardState(balance, item);
  const label = `Redeem for ${tokenCount(item.cost)}`;

  let accessibilityLabel: string;
  let reason: string | null = null;
  let onPress: (() => void) | undefined;
  switch (reward.kind) {
    case 'available':
      accessibilityLabel = onRedeem ? `Redeem ${item.name}, ${tokenCount(item.cost)}` : `Redeem ${item.name}, not connected yet`;
      onPress = onRedeem && (() => onRedeem(item));
      break;
    case 'short':
      accessibilityLabel = `Redeem ${item.name}, need ${moreTokens(reward.need)}`;
      reason = `Need ${moreTokens(reward.need)}`;
      break;
    case 'sold_out':
      accessibilityLabel = `${item.name} is sold out`;
      reason = 'Sold out';
      break;
  }
  const disabled = !onPress;

  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={[CommunityType.subheading, styles.forest]}>{item.name}</Text>
        <Text style={[CommunityType.body, styles.gray]}>{item.description}</Text>
      </View>
      <View style={styles.action}>
        <Pressable
          ref={reward.kind === 'available' ? ref : undefined}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [styles.button, disabled && styles.buttonDisabled, pressed && styles.pressed]}
        >
          <Text style={[CommunityType.body, disabled ? styles.gray : styles.forest]}>{label}</Text>
        </Pressable>
        {/* The button's label already says why; this line is for sight. */}
        {reason && (
          <Text style={[CommunityType.caption, styles.forest, styles.centered]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {reason}
          </Text>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    minHeight: 184,
    justifyContent: 'space-between',
    gap: CommunityLayout.sectionGap,
    padding: CommunityLayout.cardPadding,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  text: { gap: CommunityLayout.listGap },
  action: { gap: CommunityLayout.listGap },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: 999,
    backgroundColor: CommunityColors.lime,
  },
  // TODO(design): the frame's off label is light gray (#989D93); Dark Gray, as on the other off buttons.
  buttonDisabled: { backgroundColor: CommunityColors.lightMist },
  pressed: { opacity: 0.85 },
  forest: { color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  centered: { textAlign: 'center' },
});
