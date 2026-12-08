// The redeem sheet and its success state, on the community sheet card (as the
// sign-up sheet, Figma community-volunteer-signup-sheet). The item's name is
// the title (approved in planning). Redeeming runs only on the labeled samples:
// token exchanges aren't built.
// TODO(design): community-wallet-farm-popup and -redeem-success aren't matched yet.

import { type RefObject, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { CommunityButton, CommunitySheet, CommunitySheetLink, CommunitySheetSummary } from '@/components/community-ui';
import { WalletRedeemedCheckIcon } from '@/components/icons';
import { returnFocus } from '@/components/volunteer-sheets';
import { CommunityColors, CommunityType } from '@/constants/community-theme';
import type { RewardItem } from '@/hooks/use-wallet';
import { balanceAfter, moreTokens, tokenCount } from '@/utils/wallet';

export interface RedeemSheetProps {
  /** The item being redeemed; the sheet is open while it's set. */
  item: RewardItem | null;
  /** This farm's current balance. After a redeem it's the new one. */
  balance: number;
  /** Redeems the item and reports whether it went through. */
  onConfirm: (item: RewardItem) => boolean;
  onClose: () => void;
  /** The Redeem button that opened the sheet; focus returns there when it closes. */
  trigger: RefObject<View | null>;
}

export function RedeemSheet({ item, balance, onConfirm, onClose, trigger }: RedeemSheetProps) {
  const [redeemed, setRedeemed] = useState(false);
  const visible = item !== null;
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible) {
      returnFocus(trigger);
      setRedeemed(false);
    }
    wasVisible.current = visible;
  }, [visible, trigger]);

  const after = item ? balanceAfter(balance, item.cost) : 0;
  const canConfirm = item !== null && item.status === 'available' && after >= 0;

  function confirm() {
    if (!item || !canConfirm) return;
    if (onConfirm(item)) {
      setRedeemed(true);
      AccessibilityInfo.announceForAccessibility(`Redeemed ${item.name}`);
    }
  }

  let content = null;
  if (item && redeemed) {
    content = (
      <>
        <View style={styles.check} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <WalletRedeemedCheckIcon />
        </View>
        <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest]}>
          Redeemed
        </Text>
        <CommunitySheetSummary>
          <Text style={[CommunityType.subheading, styles.forest]}>{item.name}</Text>
          {/* TODO(design): pickup is undecided in the frames; this is the frame's placeholder line. */}
          <Text style={[CommunityType.caption, styles.muted]}>More details about your item will follow.</Text>
        </CommunitySheetSummary>
        <Text style={[CommunityType.body, styles.muted]}>Current balance: {tokenCount(balance)}</Text>
        <CommunityButton size="small" label="Done" tone="leaf" onPress={onClose} />
      </>
    );
  } else if (item) {
    content = (
      <>
        <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest]}>
          {item.name}
        </Text>
        <Text style={[CommunityType.body, styles.muted]}>{item.description}</Text>
        <CommunitySheetSummary>
          <Text accessibilityLabel={`Costs ${tokenCount(item.cost)}`} style={[CommunityType.subheading, styles.forest]}>
            {tokenCount(item.cost)}
          </Text>
          <View>
            <Text style={[CommunityType.caption, styles.muted]}>Your balance: {tokenCount(balance)}</Text>
            <Text style={[CommunityType.caption, styles.muted]}>
              {/* Never shown below zero: the sheet can't be confirmed then. */}
              Balance after: {after >= 0 ? tokenCount(after) : 'not enough tokens'}
            </Text>
          </View>
        </CommunitySheetSummary>
        <CommunityButton
          size="small"
          label="Confirm redeem"
          tone="leaf"
          onPress={canConfirm ? confirm : undefined}
          accessibilityLabel={canConfirm ? 'Confirm redeem' : `Confirm redeem, need ${moreTokens(-after)}`}
        />
        <CommunitySheetLink label="Cancel" onPress={onClose} />
      </>
    );
  }

  return (
    <CommunitySheet visible={visible} closeLabel={redeemed ? 'Close' : 'Close redeem'} onClose={onClose} testID="redeem-sheet">
      {content}
    </CommunitySheet>
  );
}

const styles = StyleSheet.create({
  check: { width: 48, height: 48 },
  forest: { color: CommunityColors.forest },
  muted: { color: CommunityColors.darkGray },
});
