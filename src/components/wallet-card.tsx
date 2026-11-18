// The Wallet card (Figma community-wallet "Farm wallet card": Default, Pressed,
// Loading). One card per farm, with that farm's balance only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WalletOpenIcon } from '@/components/icons';
import { SkeletonBar } from '@/components/volunteer-ui';
import { Radii, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import type { FarmWallet } from '@/hooks/use-wallet';
import { useTheme } from '@/hooks/use-theme';
import { walletCardLabel, walletDate, walletLocation } from '@/utils/wallet';

function CardContent({ wallet, chevron }: { wallet: FarmWallet; chevron: boolean }) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.titleRow}>
        <View style={styles.grow}>
          <Text style={[Typography.homeTitle, { color: theme.forest }]}>{wallet.name}</Text>
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>{walletLocation(wallet)}</Text>
        </View>
        {chevron && (
          <View style={styles.chevron}>
            <WalletOpenIcon />
          </View>
        )}
      </View>
      <View style={styles.balance}>
        {/* TODO(design): the frame's Leaf numeral is 2.77:1 on Mist and fails even 3:1 for large text; Forest until a passing color is chosen. */}
        <Text style={[Typography.heading3, { color: theme.forest }]}>{wallet.balance}</Text>
        <Text style={[Typography.homeSmall, { color: theme.forest }]}>tokens</Text>
      </View>
      {wallet.lastEarned ? (
        <Text style={[Typography.homeSmall, { color: theme.forest }]}>Last earned {walletDate(wallet.lastEarned)}</Text>
      ) : (
        <View />
      )}
    </>
  );
}

/** Opens that farm's wallet. The whole card is one button with one label. */
export function WalletCard({ wallet, onOpen }: { wallet: FarmWallet; onOpen?: (farmId: string) => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={walletCardLabel(wallet)}
      onPress={onOpen && (() => onOpen(wallet.farmId))}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.mist, borderColor: pressed ? theme.accent : theme.primary, borderWidth: pressed ? WalletLayout.pressedBorder : WalletLayout.cardBorder },
      ]}
    >
      <CardContent wallet={wallet} chevron />
    </Pressable>
  );
}

/**
 * The same card at the top of a farm's wallet. It opens nothing there, so it
 * isn't a button and has no chevron. TODO(design): the farm frames still show the chevron.
 */
export function WalletHeaderCard({ wallet }: { wallet: FarmWallet }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={walletCardLabel(wallet)}
      style={[styles.card, { backgroundColor: theme.mist, borderColor: theme.primary, borderWidth: WalletLayout.cardBorder }]}
    >
      <CardContent wallet={wallet} chevron={false} />
    </View>
  );
}

export function WalletCardLoading() {
  const theme = useTheme();
  return (
    <View style={[styles.card, styles.loading, { backgroundColor: theme.white }]}>
      <View style={styles.loadingTop}>
        <SkeletonBar width={WalletLayout.skeletonName} height={WalletLayout.skeletonNameHeight} />
        <SkeletonBar width={WalletLayout.skeletonLocation} height={WalletLayout.skeletonLocationHeight} />
      </View>
      <SkeletonBar width={WalletLayout.skeletonBalance} height={WalletLayout.skeletonBalanceHeight} />
      <SkeletonBar width={WalletLayout.skeletonDate} height={WalletLayout.skeletonDateHeight} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: WalletLayout.cardHeight,
    padding: WalletLayout.cardPadding - WalletLayout.cardBorder,
    justifyContent: 'space-between',
    borderRadius: Radii.homeCommunity,
  },
  loading: { padding: WalletLayout.cardPadding },
  loadingTop: { gap: WalletLayout.textGap },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: WalletLayout.textGap },
  grow: { flex: 1, minWidth: 0, gap: WalletLayout.textGap / 2 },
  chevron: { width: WalletLayout.chevron, height: WalletLayout.chevron, marginTop: WalletLayout.textGap / 2, transform: [{ rotate: '180deg' }] },
  balance: { flexDirection: 'row', alignItems: 'center', gap: WalletLayout.textGap },
});
