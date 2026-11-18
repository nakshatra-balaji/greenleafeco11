// The redeem bottom sheet and its success state (Figma
// community-wallet-redeem-sheet, -redeem-success), on the ui-spec §3.7 bottom
// sheet. The frames have no title row or ×; both are added from §3.7 and §5,
// with the item name as the title (approved in planning).

import { type RefObject, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { VolunteerCloseIcon, WalletRedeemedCheckIcon } from '@/components/icons';
import { VolunteerButton } from '@/components/volunteer-ui';
import { returnFocus } from '@/components/volunteer-sheets';
import { MobileLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { RewardItem } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';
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
  const theme = useTheme();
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

  return (
    // The Modal keeps focus inside the sheet; onRequestClose handles Android back and Escape on web (ui-spec §5).
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={redeemed ? 'Close' : 'Close redeem'}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
        />
        {item && (
          <View testID="redeem-sheet" accessibilityViewIsModal style={[styles.sheet, { backgroundColor: theme.white }]}>
            <View style={styles.handleRegion}>
              <View style={[styles.handle, { backgroundColor: theme.gray5 }]} />
            </View>
            {redeemed ? (
              <>
                <View style={styles.titleRow}>
                  <View style={styles.check} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <WalletRedeemedCheckIcon />
                  </View>
                  <CloseButton onPress={onClose} />
                </View>
                <Text accessibilityRole="header" style={[Typography.heading4, { color: theme.forest }]}>
                  Redeemed
                </Text>
                <Text style={[Typography.homeTitle, { color: theme.forest }]}>{item.name}</Text>
                {/* TODO(design): pickup is undecided in the frames; this is the frame's placeholder line. */}
                <Text style={[Typography.homeSmall, { color: theme.forest }]}>More details about your item will follow.</Text>
                <Text style={[Typography.homeSmall, { color: theme.forest }]}>Current balance: {tokenCount(balance)}</Text>
                <VolunteerButton label="Done" tone="lime" onPress={onClose} />
              </>
            ) : (
              <>
                <View style={styles.titleRow}>
                  <Text accessibilityRole="header" style={[Typography.homeTitle, styles.grow, { color: theme.forest }]}>
                    {item.name}
                  </Text>
                  <CloseButton onPress={onClose} />
                </View>
                <View accessible accessibilityLabel={`Costs ${tokenCount(item.cost)}`} style={[styles.cost, { backgroundColor: theme.mist }]}>
                  <Text style={[Typography.heading5, { color: theme.forest }]}>{item.cost}</Text>
                  <Text style={[Typography.homeSmall, { color: theme.forest }]}>tokens</Text>
                </View>
                <View style={[styles.summary, { backgroundColor: theme.mist }]}>
                  <Text style={[Typography.homeSmall, { color: theme.forest }]}>Your balance: {tokenCount(balance)}</Text>
                  <Text style={[Typography.homeSmall, { color: theme.forest }]}>Cost: {tokenCount(item.cost)}</Text>
                  <Text style={[Typography.homeSmall, { color: theme.forest }]}>
                    {/* Never shown below zero: the sheet can't be confirmed then. */}
                    Balance after: {after >= 0 ? tokenCount(after) : 'not enough tokens'}
                  </Text>
                </View>
                <VolunteerButton
                  label="Confirm redeem"
                  tone="lime"
                  onPress={canConfirm ? confirm : undefined}
                  accessibilityLabel={canConfirm ? 'Confirm redeem' : `Confirm redeem, need ${moreTokens(-after)}`}
                />
                <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} style={styles.link}>
                  <Text style={[Typography.homeSmall, styles.centered, { color: theme.forest }]}>Cancel</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onPress} style={styles.close}>
      <VolunteerCloseIcon />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MobileLayout.contentWidth,
    paddingHorizontal: WalletLayout.cardPadding,
    paddingTop: WalletLayout.textGap * 1.5,
    paddingBottom: WalletLayout.cardPadding,
    gap: WalletLayout.listGap,
    borderTopLeftRadius: Radii.homeCommunity,
    borderTopRightRadius: Radii.homeCommunity,
  },
  handleRegion: { alignItems: 'center' },
  // TODO(design): the frame's handle is 40px wide; the shared token is 36px.
  handle: { width: Sizes.sheetHandleWidth, height: Sizes.sheetHandleHeight, borderRadius: Radii.round },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: WalletLayout.textGap },
  grow: { flex: 1, minWidth: 0 },
  check: { width: WalletLayout.sheetIcon, height: WalletLayout.sheetIcon },
  close: {
    width: MobileLayout.minTouchTarget,
    height: MobileLayout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -(MobileLayout.minTouchTarget - Sizes.homeIcon) / 2,
  },
  cost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: WalletLayout.textGap,
    width: WalletLayout.sheetCostWidth,
    height: WalletLayout.sheetCostHeight,
    borderRadius: Radii.round,
  },
  summary: { padding: WalletLayout.rowPadding, gap: WalletLayout.textGap, borderRadius: Radii.homeCommunity },
  link: { minHeight: MobileLayout.minTouchTarget, justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
