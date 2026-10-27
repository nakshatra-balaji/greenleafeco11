import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

interface RoutePlaceholderProps {
  title: string;
}

// Temporary route content. Each screen is replaced by its corresponding UI ticket.
export function RoutePlaceholder({ title }: RoutePlaceholderProps) {
  return (
    <ThemedView style={styles.container}>
      <ThemedView style={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header" style={styles.centered}>
          {title}
        </ThemedText>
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
  },
  centered: {
    textAlign: 'center',
  },
});
