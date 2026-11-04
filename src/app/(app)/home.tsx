import { useState } from 'react';
import { FarmDashboard } from '@/components/farm-dashboard';
import { Button, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

// TODO(design): shared placeholder Home and account states.
// Placeholder home screen. Replaced by real screens as features are built.
export default function HomeScreen() {
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    try {
      // Signing out clears the signed-in state, and the routing rules return to Landing.
      await signOut();
    } catch {
      setError('Unable to sign out. Please try again.');
      setSigningOut(false);
    }
  }

  if (profile?.role === 'farm') return <FarmDashboard />;

  return (
    <ThemedView style={styles.container}>
      <ThemedView style={styles.content}>
        <ThemedText type="title" accessibilityRole="header" style={styles.centered}>
          Green Leaf
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          Regenerative farming pilot program
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
          The app is under construction.
        </ThemedText>
        {profile ? (
          <>
            <ThemedText style={styles.centered}>
              Signed in as {profile.name} ({profile.role})
            </ThemedText>
            <Button
              title={signingOut ? 'Signing out…' : 'Sign out'}
              disabled={signingOut}
              onPress={() => void logout()}
            />
            {profile.role === 'admin' && (
              // The invite screen itself is still a placeholder (auth-implementation-plan.md 4.7).
              <Button title="Invite user" onPress={() => router.push('/invite')} />
            )}
          </>
        ) : null}
        {error && (
          <ThemedView type="backgroundElement" style={styles.error}>
            <ThemedText accessibilityRole="alert">{error}</ThemedText>
          </ThemedView>
        )}
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'center',
    gap: Spacing.three,
  },
  error: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
});
