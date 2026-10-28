import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { ThemedText } from '@/components/themed-text';
import { CONSENT } from '@/constants/consent';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { SelfRegistrationRole } from '@/services/auth-service';

// The consent disclosures for the role being registered (consent-disclosures.md),
// or both roles when opened without one. TODO(design): the layout isn't designed.
export default function DisclosuresScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const roles: SelfRegistrationRole[] =
    role === 'farm' || role === 'community_member' ? [role] : ['farm', 'community_member'];

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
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
            {roles.length === 1 ? CONSENT[roles[0]].title : 'Consent Disclosures'}
          </ThemedText>
          {roles.map((shownRole) => (
            <View key={shownRole} style={styles.section}>
              {roles.length > 1 ? (
                <ThemedText style={[styles.heading, { color: theme.gray1 }]}>
                  {CONSENT[shownRole].title}
                </ThemedText>
              ) : null}
              {CONSENT[shownRole].sections.map((section) => (
                <View key={section.heading} style={styles.paragraph}>
                  <ThemedText style={[styles.heading, { color: theme.gray1 }]}>
                    {section.heading}
                  </ThemedText>
                  <ThemedText style={[styles.body, { color: theme.gray2 }]}>{section.body}</ThemedText>
                </View>
              ))}
            </View>
          ))}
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
  section: {
    gap: Spacing.three,
  },
  paragraph: {
    gap: Spacing.one,
  },
  heading: {
    ...Typography.bodySmallBold,
  },
  body: {
    ...Typography.bodySmall,
  },
});
