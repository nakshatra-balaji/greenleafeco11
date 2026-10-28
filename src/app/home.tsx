import { StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const { name, role } = useLocalSearchParams<{ name?: string | string[]; role?: string | string[] }>();
  const displayName = Array.isArray(name) ? name[0] : name;
  const displayRole = Array.isArray(role) ? role[0] : role;

  return (
    <ThemedView style={styles.container}>
      <ThemedView style={styles.content}>
        <ThemedText type="title" accessibilityRole="header" style={styles.centered}>
          Green Leaf
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          Regenerative farming pilot program
        </ThemedText>
        {displayName && displayRole ? (
          <ThemedText type="small" style={styles.centered}>
            Signed in as {displayName} ({displayRole})
          </ThemedText>
        ) : (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
            The app is under construction.
          </ThemedText>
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
  centered: {
    textAlign: 'center',
  },
});
