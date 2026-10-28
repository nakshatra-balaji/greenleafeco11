import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// TODO(design): placeholder for setup step 1 (Contact). The real step collects the
// farm name and contact fields and creates the farm with createFarm()
// (auth-implementation-plan.md 4.6).
export default function FarmContactScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <BrandHeader />
          <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.primary }]}>
            Contact
          </ThemedText>
          <ThemedText style={[styles.body, { color: theme.gray3 }]}>
            Farm setup is coming soon.
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: Sizes.maxAuthWidth,
    gap: Spacing.stack,
  },
  title: {
    ...Typography.heading4,
  },
  body: {
    ...Typography.bodySmall,
  },
});
