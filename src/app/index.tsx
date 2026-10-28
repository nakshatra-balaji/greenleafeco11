import { Button, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

import { useHomeAccount } from '@/hooks/use-home-account';

// TODO(design): shared placeholder Home and account states.
// Placeholder home screen. Replaced by real screens as features are built.
export default function HomeScreen() {
  const { profile, loading, error, signingOut, logout, retry } = useHomeAccount();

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
        {loading ? (
          <ThemedText accessibilityLiveRegion="polite">Loading…</ThemedText>
        ) : profile ? (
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
              <>
                {/* GLE-106 will provide the invitation destination. */}
                <Button title="Invite user" disabled />
                <ThemedText type="small" themeColor="textSecondary">
                  Invitations are under construction.
                </ThemedText>
              </>
            )}
          </>
        ) : !error ? (
          <ThemedText>Please sign in to continue.</ThemedText>
        ) : null}
        {error && (
          <ThemedView type="backgroundElement" style={styles.error}>
            <ThemedText accessibilityRole="alert">{error}</ThemedText>
            {!profile && <Button title="Try again" onPress={retry} />}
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
    maxWidth: 480,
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
