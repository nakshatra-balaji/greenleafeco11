// Community member home (Figma community-home). Presentation only: it renders
// the props it's given, so the planned game-like restyle can replace this file
// without touching data loading (community-home.tsx, use-role-home-data.ts).

import { StyleSheet, Text, View } from 'react-native';

import { NavFarmsIcon, NavHomeIcon, NavVolunteerIcon, NavWalletIcon } from '@/components/icons';
import {
  HomeActionButton,
  HomeCard,
  HomeDataState,
  HomeListRow,
  HomeMutedText,
  HomeSectionTitle,
  HomeShell,
  HomeSignOut,
} from '@/components/role-home-ui';
import { HomeLayout, Sizes, Typography } from '@/constants/theme';
import type { CommunityHomeData, HomeData, SignupStatus } from '@/hooks/use-role-home-data';
import { useTheme } from '@/hooks/use-theme';
import { formatShortDate, formatTokenAmount } from '@/utils/home-format';


function signupSubtitle(status: SignupStatus, date: string) {
  if (status === 'awaiting_confirmation') return 'Awaiting farm confirmation';
  return `${formatShortDate(date)} – ${status === 'upcoming' ? 'upcoming' : 'completed'}`;
}

export interface CommunityHomeViewProps {
  name: string;
  state: HomeData<CommunityHomeData>;
  onVerifyBadge: () => void;
  /** Opens farm discovery (the Farms item in the bottom bar). */
  onOpenFarms?: () => void;
  onEditProfile?: () => void;
  /** Opens the Volunteer tab (the button and the Volunteer item in the bottom bar). */
  onFindOpportunities?: () => void;
  /** Opens the Wallet (the Wallet item in the bottom bar). */
  onOpenWallet?: () => void;
  notifications?: { unreadCount: number; onPress: () => void };
  signOut: { signingOut: boolean; error: string | null; onSignOut: () => void };
}

export function CommunityHomeView({ name, state, onVerifyBadge, onOpenFarms, onEditProfile, onFindOpportunities, onOpenWallet, notifications, signOut }: CommunityHomeViewProps) {
  const theme = useTheme();
  const nav = [
    { label: 'Home', icon: <NavHomeIcon />, selected: true },
    { label: 'Farms', icon: <NavFarmsIcon />, onPress: onOpenFarms },
    { label: 'Volunteer', icon: <NavVolunteerIcon />, onPress: onFindOpportunities },
    { label: 'Wallet', icon: <NavWalletIcon />, onPress: onOpenWallet },
  ];

  return (
    <HomeShell variant="community" name={name} nav={nav} notifications={notifications}>
      <HomeDataState
        variant="community"
        state={state}
        unavailableMessage="Your tokens and volunteering will appear here once they're connected."
      >
        {(data) => (
          <HomeCard variant="community" style={styles.balanceCard}>
            <View style={[styles.balance, { borderColor: theme.borderSubtle }]}>
              <Text accessibilityRole="header" style={[Typography.heading1, { color: theme.primary }]}>
                {data.tokenBalance} tokens
              </Text>
            </View>
            <View style={styles.ledger}>
              {data.recentLedger.length === 0 ? (
                <HomeMutedText>No token activity yet.</HomeMutedText>
              ) : (
                data.recentLedger.map((entry) => (
                  <View key={entry.id} style={styles.ledgerEntry}>
                    <Text style={[Typography.homeBody, styles.shrink, { color: theme.forest }]}>
                      {entry.label} · {formatShortDate(entry.date)}
                    </Text>
                    <Text style={[Typography.homeBody, { color: theme.primary }]}>{formatTokenAmount(entry.amount)}</Text>
                  </View>
                ))
              )}
            </View>
          </HomeCard>
        )}
      </HomeDataState>

      <View style={styles.actions}>
        <HomeActionButton variant="community" label="Verify a badge" onPress={onVerifyBadge} />
        <HomeActionButton variant="community" label="Find volunteer opportunities" tone="secondary" onPress={onFindOpportunities} />
      </View>

      <View style={styles.section}>
        <HomeSectionTitle>My volunteering</HomeSectionTitle>
        {state.status === 'ready' &&
          (state.data.signups.length === 0 ? (
            <HomeMutedText>You haven&apos;t signed up for any opportunities yet.</HomeMutedText>
          ) : (
            state.data.signups.map((signup) => (
              <HomeListRow key={signup.id} variant="community" title={signup.title} subtitle={signupSubtitle(signup.status, signup.date)} />
            ))
          ))}
        {state.status !== 'ready' && <HomeMutedText>Your signups will appear here.</HomeMutedText>}
      </View>

      {onEditProfile && <HomeActionButton variant="community" label="Edit profile" tone="secondary" onPress={onEditProfile} />}
      <HomeSignOut {...signOut} />
    </HomeShell>
  );
}

const styles = StyleSheet.create({
  balanceCard: { padding: HomeLayout.cardPadding, gap: HomeLayout.ledgerGap },
  balance: { borderBottomWidth: Sizes.hairline, paddingBottom: HomeLayout.itemGap },
  ledger: { gap: HomeLayout.itemGap },
  ledgerEntry: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: HomeLayout.itemGap },
  shrink: { flexShrink: 1 },
  actions: { gap: HomeLayout.itemGap },
  section: { gap: HomeLayout.itemGap },
});
