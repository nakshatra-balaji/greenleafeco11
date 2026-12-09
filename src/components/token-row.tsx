// An activity row (Figma community-wallet-farm "token usage", December
// community design): what earned or spent tokens, its date, and a pill, Lime
// for earned and Light Mist for redeemed. The sign is in the words read aloud
// ("earned 2 tokens"), not only the pill color. A redemption also says whether
// it is waiting for pickup or collected.

import { StyleSheet, Text, View } from 'react-native';

import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { WalletActivity } from '@/hooks/use-wallet';
import { pickupLabel, signedAmount, tokenRowLabel, walletDate } from '@/utils/wallet';

export function TokenRow({ entry }: { entry: WalletActivity }) {
  const pickup = pickupLabel(entry);
  return (
    <View accessible accessibilityLabel={tokenRowLabel(entry)} style={styles.row}>
      <View style={styles.text}>
        <Text style={[CommunityType.body, styles.forest]}>{entry.title}</Text>
        {/* A redemption's pickup goes after the date; there's no frame for it. */}
        <Text style={[CommunityType.caption, styles.gray]}>{pickup ? `${walletDate(entry.date)} · ${pickup}` : walletDate(entry.date)}</Text>
      </View>
      <View style={[styles.pill, entry.type === 'earned' && styles.earned]}>
        <Text style={[CommunityType.body, styles.forest]}>{signedAmount(entry)} tokens</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: CommunityLayout.listGap,
    padding: CommunityLayout.cardPadding,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  text: { flex: 1, minWidth: 0, gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
  gray: { color: CommunityColors.darkGray },
  pill: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: CommunityLayout.pillPaddingX,
    borderRadius: 999,
    backgroundColor: CommunityColors.lightMist,
  },
  earned: { backgroundColor: CommunityColors.lime },
});
