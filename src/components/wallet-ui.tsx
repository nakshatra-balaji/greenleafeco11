// Shared presentation for the community Wallet screens (Figma community-wallet*):
// the bottom bar, the token stat pill, and the section heading. Nothing here
// loads data.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { NavFarmsIcon, NavHomeOutlineIcon, NavVolunteerIcon, NavWalletSelectedIcon } from '@/components/icons';
import type { HomeNavItem } from '@/components/role-home-ui';
import { Radii, Typography } from '@/constants/theme';
import { WalletLayout } from '@/constants/wallet-layout';
import { useTheme } from '@/hooks/use-theme';

export interface WalletNavProps {
  onHome: () => void;
  onFarms: () => void;
  onVolunteer: () => void;
  /** Returns to the Wallet tab from a farm's wallet; the tab itself leaves it out. */
  onWallet?: () => void;
}

/** Wallet is selected on every wallet screen. */
export function walletNav({ onHome, onFarms, onVolunteer, onWallet }: WalletNavProps): HomeNavItem[] {
  return [
    { label: 'Home', icon: <NavHomeOutlineIcon />, onPress: onHome },
    { label: 'Farms', icon: <NavFarmsIcon />, onPress: onFarms },
    { label: 'Volunteer', icon: <NavVolunteerIcon />, onPress: onVolunteer },
    { label: 'Wallet', icon: <NavWalletSelectedIcon />, selected: true, onPress: onWallet },
  ];
}

/**
 * The token stat pill: "5 tokens" on Mist, "+2 tokens" on Lime. Forest text on
 * both (Lime always takes dark text). `accessibilityLabel` makes it one element.
 */
export function TokenPill({
  amount,
  tone = 'mist',
  accessibilityLabel,
  style,
}: {
  amount: string;
  tone?: 'mist' | 'lime';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[styles.pill, { backgroundColor: tone === 'lime' ? theme.accent : theme.mist }, style]}
    >
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>{amount}</Text>
      <Text style={[Typography.homeSmall, { color: theme.forest }]}>tokens</Text>
    </View>
  );
}

/** "Redeem" and "Activity" (Figma Mobile/H2). */
export function WalletSection({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: WalletLayout.textGap,
    height: WalletLayout.pillHeight,
    paddingHorizontal: WalletLayout.pillPaddingX,
    borderRadius: Radii.round,
  },
  section: { gap: WalletLayout.listGap },
});
