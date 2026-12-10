// The redeem sheet and its success state (Figma community-wallet-farm-popup
// and community-wallet-redeem-success, December community design), on the
// community sheet card. The item's name is the title (approved in planning).
// Redeeming spends the tokens at once (decided 2026-12-08; api.md §6.8).

import { type RefObject, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { CommunityButton, CommunitySheet, CommunitySheetLink, CommunitySheetSummary } from '@/components/community-ui';
import { returnFocus } from '@/components/volunteer-sheets';
import { CommunityColors, CommunityType } from '@/constants/community-theme';
import type { RedeemResult, RewardItem } from '@/hooks/use-wallet';
import { newRequestId } from '@/utils/request-id';
import { balanceAfter, moreTokens, tokenCount } from '@/utils/wallet';

export interface RedeemSheetProps {
  /** The item being redeemed, as it is now; the sheet is open while it's set. */
  item: RewardItem | null;
  /** This farm's current balance. */
  balance: number;
  /** Redeems the item. `requestId` stays the same while the sheet is open, so trying again can't spend twice. */
  onConfirm: (item: RewardItem, requestId: string) => Promise<RedeemResult>;
  onClose: () => void;
  /** The Redeem button that opened the sheet; focus returns there when it closes. */
  trigger: RefObject<View | null>;
}

type Stage = { kind: 'confirm'; busy: boolean; error: string | null } | { kind: 'redeemed'; balance?: number };

const CONFIRM: Stage = { kind: 'confirm', busy: false, error: null };

export function RedeemSheet({ item, balance, onConfirm, onClose, trigger }: RedeemSheetProps) {
  const [stage, setStage] = useState<Stage>(CONFIRM);
  const visible = item !== null;
  const wasVisible = useRef(visible);
  // One per opening: an answer that arrives after the sheet closed is dropped.
  const opening = useRef(0);
  const requestId = useRef(newRequestId());
  useEffect(() => {
    if (!wasVisible.current && visible) {
      opening.current += 1;
      requestId.current = newRequestId();
    }
    if (wasVisible.current && !visible) {
      opening.current += 1;
      returnFocus(trigger);
      setStage(CONFIRM);
    }
    wasVisible.current = visible;
  }, [visible, trigger]);

  const after = item ? balanceAfter(balance, item.cost) : 0;
  const busy = stage.kind === 'confirm' && stage.busy;
  const canConfirm = item !== null && item.status === 'available' && after >= 0 && !busy;

  async function confirm() {
    if (!item || !canConfirm) return;
    const current = opening.current;
    setStage({ kind: 'confirm', busy: true, error: null });
    const result = await onConfirm(item, requestId.current);
    if (current !== opening.current) return;
    if (result.ok) {
      setStage({ kind: 'redeemed', balance: result.balance });
      AccessibilityInfo.announceForAccessibility(`Redeemed ${item.name}`);
    } else {
      setStage({ kind: 'confirm', busy: false, error: result.message });
    }
  }

  let content = null;
  if (item && stage.kind === 'redeemed') {
    content = (
      <>
        <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest, styles.centered]}>
          Redeemed
        </Text>
        <CommunitySheetSummary>
          <View>
            <Text style={[CommunityType.body, styles.forest]}>{item.name}</Text>
            <Text style={[CommunityType.body, styles.forest]}>Current balance: {tokenCount(stage.balance ?? balance)}</Text>
          </View>
        </CommunitySheetSummary>
        {/* TODO(design): the frame has no pickup line; how pickup works is up to each farm. The wallet shows where to pick up (api.md §6.25). */}
        <Text style={[CommunityType.caption, styles.muted, styles.centered]}>
          The farm will hand it over when you pick it up. Where to find them is on this farm’s wallet.
        </Text>
        <CommunityButton size="small" label="Done" tone="lime" onPress={onClose} />
      </>
    );
  } else if (item && stage.kind === 'confirm') {
    let reason: string | null = null;
    if (item.status === 'sold_out') reason = 'sold out';
    else if (after < 0) reason = `need ${moreTokens(-after)}`;
    const label = busy ? 'Redeeming…' : `Redeem for ${tokenCount(item.cost)}`;
    content = (
      <>
        <Text accessibilityRole="header" style={[CommunityType.heading, styles.forest, styles.centered]}>
          {item.name}
        </Text>
        <CommunitySheetSummary>
          <View>
            <Text style={[CommunityType.body, styles.forest]}>Your balance: {tokenCount(balance)}</Text>
            <Text style={[CommunityType.body, styles.forest]}>Cost: {tokenCount(item.cost)}</Text>
            <Text style={[CommunityType.body, styles.forest]}>
              {/* Never shown below zero: the sheet can't be confirmed then. */}
              Balance after: {after >= 0 ? tokenCount(after) : 'not enough tokens'}
            </Text>
          </View>
        </CommunitySheetSummary>
        {stage.error && (
          <Text accessibilityRole="alert" style={[CommunityType.body, styles.forest, styles.centered]}>
            {stage.error}
          </Text>
        )}
        <CommunityButton
          size="small"
          label={label}
          tone="lime"
          onPress={canConfirm ? confirm : undefined}
          accessibilityLabel={reason ? `${label}, ${reason}` : label}
        />
        <CommunitySheetLink label="Cancel" onPress={onClose} />
      </>
    );
  }

  return (
    <CommunitySheet visible={visible} closeLabel={stage.kind === 'redeemed' ? 'Close' : 'Close redeem'} onClose={onClose} testID="redeem-sheet">
      {content}
    </CommunitySheet>
  );
}

const styles = StyleSheet.create({
  forest: { color: CommunityColors.forest },
  muted: { color: CommunityColors.darkGray },
  centered: { textAlign: 'center' },
});
