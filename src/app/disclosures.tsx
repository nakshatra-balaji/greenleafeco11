import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// TODO(design): placeholder until the client provides the Pilot Program Disclosures
// text. When it arrives, replace this screen and change CONSENT_VERSION.
export default function DisclosuresScreen() {
  const theme = useTheme();
  const router = useRouter();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/role-selection');
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <BrandHeader />
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Back"
            onPress={goBack}
            style={styles.back}
          >
            <ThemedText style={[styles.backLabel, { color: theme.gray3 }]}>← Back</ThemedText>
          </Pressable>
          <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.primary }]}>
            Pilot Program Disclosures
          </ThemedText>
          <ThemedText style={[styles.body, { color: theme.gray3 }]}>
            The full disclosures are coming soon.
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
  back: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    minHeight: 34,
    justifyContent: 'center',
  },
  backLabel: {
    ...Typography.bodySmallBold,
  },
  title: {
    ...Typography.heading4,
  },
  body: {
    ...Typography.bodySmall,
  },
});
