import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { HomeActionButton, HomeCard, HomeShell, HomeTextLink } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { Radii, ReviewerTypography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useSignOut } from '@/hooks/use-sign-out';
import { useReviewerNav } from '@/hooks/use-reviewer-nav';
import { useTheme } from '@/hooks/use-theme';

export default function ReviewerProfileScreen() {
  const router = useRouter();
  const { profile, session } = useAuth();
  const { signingOut, error, signOut } = useSignOut();
  const theme = useTheme();
  const openHome = (tab: 'Queue' | 'History') => router.replace({ pathname: '/home', params: { tab } });
  const nav = useReviewerNav('Profile', { onHome: () => openHome('Queue'), onCriteria: () => router.push('/reviewer-criteria') });

  return (
    <HomeShell variant="reviewer" name="" pageTitle="Profile" nav={nav} fixedHeader account={{ onPress: () => undefined, selected: true }}>
      <Text accessibilityRole="header" style={[ReviewerTypography.sectionTitle, { color: theme.reviewerForest }]}>Account details</Text>
      <HomeCard variant="reviewer" style={styles.card}>
        <View style={styles.field}>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>Reviewer’s name</Text>
          <Text selectable style={[ReviewerTypography.cardTitle, { color: theme.reviewerForest }]}>{profile?.name ?? 'Unavailable'}</Text>
        </View>
        <View style={styles.field}>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>Email address</Text>
          <Text selectable style={[ReviewerTypography.body, { color: theme.reviewerForest }]}>{session?.user.email ?? 'Unavailable'}</Text>
        </View>
        <View style={[styles.role, { backgroundColor: theme.reviewerCanvas }]}>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerForest }]}>Authorized Reviewer</Text>
        </View>
      </HomeCard>
      <HomeActionButton variant="reviewer" tone="secondary" label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signingOut ? undefined : () => void signOut()} />
      {error && <ErrorBanner message={error} />}
      <HomeTextLink label="Delete account" onPress={signingOut ? undefined : () => router.push('/delete-account')} />
    </HomeShell>
  );
}

const styles = StyleSheet.create({
  card: { padding: ReviewerLayout.cardPadding, gap: 24 },
  field: { gap: ReviewerLayout.fieldGap },
  role: { alignSelf: 'flex-start', borderRadius: Radii.round, paddingHorizontal: 12, paddingVertical: 10 },
});
