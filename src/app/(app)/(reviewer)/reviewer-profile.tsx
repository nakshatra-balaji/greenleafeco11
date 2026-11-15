import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { NavCriteriaAwardIcon, NavHistoryIcon, NavHomeIcon, NavProfileIcon } from '@/components/icons';
import { HomeActionButton, HomeCard, HomeShell } from '@/components/role-home-ui';
import { Radii, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useSignOut } from '@/hooks/use-sign-out';
import { useTheme } from '@/hooks/use-theme';

export default function ReviewerProfileScreen() {
  const router = useRouter();
  const { profile, session } = useAuth();
  const { signingOut, error, signOut } = useSignOut();
  const theme = useTheme();
  const openHome = (tab: 'Queue' | 'History') => router.replace({ pathname: '/home', params: { tab } });
  const nav = [
    { label: 'Home', icon: <NavHomeIcon color={theme.forest} />, onPress: () => openHome('Queue') },
    { label: 'History', icon: <NavHistoryIcon />, onPress: () => openHome('History') },
    { label: 'Criteria', icon: <NavCriteriaAwardIcon /> },
    { label: 'Profile', icon: <NavProfileIcon color={theme.accent} />, selected: true },
  ];

  return (
    <HomeShell variant="reviewer" name="" pageTitle="Profile" nav={nav} fixedHeader>
      <Text accessibilityRole="header" style={[Typography.heading5, { color: theme.forest }]}>Account details</Text>
      <HomeCard variant="reviewer" style={styles.card}>
        <View style={styles.field}>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Reviewer’s name</Text>
          <Text selectable style={[Typography.homeTitle, { color: theme.forest }]}>{profile?.name ?? 'Unavailable'}</Text>
        </View>
        <View style={styles.field}>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Email address</Text>
          <Text selectable style={[Typography.homeBody, { color: theme.forest }]}>{session?.user.email ?? 'Unavailable'}</Text>
        </View>
        <View style={[styles.role, { backgroundColor: theme.mist }]}>
          <Text style={[Typography.homeSmall, { color: theme.forest }]}>Authorized Reviewer</Text>
        </View>
      </HomeCard>
      <HomeActionButton variant="reviewer" tone="secondary" label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signingOut ? undefined : () => void signOut()} />
      {error && <ErrorBanner message={error} />}
    </HomeShell>
  );
}

const styles = StyleSheet.create({
  card: { padding: 24, gap: 28 },
  field: { gap: 12 },
  role: { alignSelf: 'flex-start', borderRadius: Radii.round, paddingHorizontal: 12, paddingVertical: 10 },
});
