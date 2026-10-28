import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

// TODO(design): placeholder for setup step 1 (Contact). The real step collects the
// farm name and contact fields and creates the farm with createFarm()
// (auth-implementation-plan.md 4.6).
export default function FarmContactScreen() {
  const theme = useTheme();
  const auth = useAuth();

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
          {/* Provisional sign-out (auth-implementation-plan.md 4.6), so a new farm isn't stuck here. */}
          <Pressable accessibilityRole="link" onPress={() => void auth.signOut()}>
            <ThemedText style={[styles.link, { color: theme.primary }]}>Sign out</ThemedText>
          </Pressable>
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
  link: {
    ...Typography.bodySmallBold,
  },
});
