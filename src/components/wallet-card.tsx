// The Wallet card (Figma community-wallet "Farm wallet card", December
// community design): the farm's glowing balance, a chevron, the farm's name and
// place, and when tokens were last earned there. One card per farm, with that
// farm's balance only.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlowNumber } from '@/components/community-ui';
import { CommunityChevronRightIcon } from '@/components/icons';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import type { FarmWallet } from '@/hooks/use-wallet';
import { walletCardLabel, walletDate, walletLocation } from '@/utils/wallet';

function tokenWord(count: number): string {
  return count === 1 ? 'token' : 'tokens';
}

/** Opens that farm's wallet. The whole card is one button with one label. */
export function WalletCard({ wallet, onOpen }: { wallet: FarmWallet; onOpen?: (farmId: string) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={walletCardLabel(wallet)}
      accessibilityState={{ disabled: !onOpen }}
      disabled={!onOpen}
      onPress={onOpen && (() => onOpen(wallet.farmId))}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.balanceRow}>
        <GlowNumber value={String(wallet.balance)} label={tokenWord(wallet.balance)} size="balance" />
        {onOpen && <CommunityChevronRightIcon />}
      </View>
      <View style={styles.farm}>
        <Text style={[CommunityType.subheading, styles.forest]}>{wallet.name}</Text>
        {walletLocation(wallet) !== '' && <Text style={[CommunityType.body, styles.forest]}>{walletLocation(wallet)}</Text>}
      </View>
      {wallet.lastEarned && <Text style={[CommunityType.caption, styles.forest]}>Last earned {walletDate(wallet.lastEarned)}</Text>}
    </Pressable>
  );
}

/**
 * The same card, centered, at the top of a farm's wallet (Figma "Farm Wallet
 * Card Expanded"). It opens nothing there, so it isn't a button and has no chevron.
 */
export function WalletHeroCard({ wallet }: { wallet: FarmWallet }) {
  return (
    <View accessible accessibilityLabel={walletCardLabel(wallet)} style={[styles.card, styles.hero]}>
      <GlowNumber value={String(wallet.balance)} label={tokenWord(wallet.balance)} size="balance" />
      <View style={[styles.farm, styles.hero]}>
        <Text style={[CommunityType.subheading, styles.forest, styles.centered]}>{wallet.name}</Text>
        {walletLocation(wallet) !== '' && <Text style={[CommunityType.body, styles.forest, styles.centered]}>{walletLocation(wallet)}</Text>}
      </View>
      {wallet.lastEarned && <Text style={[CommunityType.caption, styles.forest]}>Last earned {walletDate(wallet.lastEarned)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center' },
  centered: { textAlign: 'center' },
  card: {
    gap: CommunityLayout.walletCardGap,
    paddingHorizontal: CommunityLayout.walletCardPaddingX,
    paddingVertical: CommunityLayout.walletCardPaddingY,
    borderWidth: 1,
    borderColor: CommunityColors.mist,
    borderRadius: CommunityLayout.cardRadius,
    backgroundColor: CommunityColors.white,
  },
  pressed: { backgroundColor: CommunityColors.lightMist },
  balanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  farm: { gap: CommunityLayout.listGap },
  forest: { color: CommunityColors.forest },
});
