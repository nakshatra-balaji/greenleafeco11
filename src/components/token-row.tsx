// A token row (Figma community-wallet-farm "Token row": Earned, Redeemed). The
// sign is in the words read aloud ("earned 2 tokens"), not only the pill color.

import { StyleSheet, Text, View } from 'react-native';

import { TokenPill } from '@/components/wallet-ui';
import { Radii, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { WalletActivity } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';
import { signedAmount, tokenRowLabel, walletDate } from '@/utils/wallet';

export function TokenRow({ entry }: { entry: WalletActivity }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={tokenRowLabel(entry)} style={[styles.row, { backgroundColor: theme.white }]}>
      <View style={styles.text}>
        <Text style={[Typography.homeSmall, { color: theme.forest }]}>{entry.title}</Text>
        <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{walletDate(entry.date)}</Text>
      </View>
      <TokenPill amount={signedAmount(entry)} tone={entry.type === 'earned' ? 'lime' : 'mist'} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: WalletLayout.textGap,
    padding: WalletLayout.rowPadding,
    borderRadius: Radii.homeCommunity,
  },
  text: { flex: 1, minWidth: 0, gap: WalletLayout.textGap },
});
