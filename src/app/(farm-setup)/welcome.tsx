import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import {
  BadgeApprovedIcon,
  CheckCircleFilledIcon,
  CheckCircleIcon,
  NavigationIcon,
  SproutWelcomeIcon,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { WelcomeDecoration } from '@/components/welcome-decoration';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

const NEXT_STEPS: { label: string; icon: ReactNode }[] = [
  { label: 'Add your farm details', icon: <CheckCircleFilledIcon /> },
  { label: 'Set up crop tracking', icon: <CheckCircleIcon /> },
  { label: 'Explore your dashboard', icon: <NavigationIcon /> },
];

export default function FarmWelcomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();

  function setUpFarm() {
    // Welcome shows only right after sign-up; clearing the flag keeps the farm
    // on the Contact step until its farm exists.
    auth.finishWelcome();
    router.replace('/contact');
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <BrandHeader />
          <View style={styles.body}>
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={[
                styles.illustration,
                { backgroundColor: theme.successTint, borderColor: theme.primary },
              ]}
            >
              <SproutWelcomeIcon />
              <View style={styles.badge}>
                <BadgeApprovedIcon />
              </View>
            </View>
            {/* TODO(design): white on the success green is below 4.5:1 contrast (ui-spec §5). */}
            <View style={[styles.pill, { backgroundColor: theme.success }]}>
              <ThemedText style={[styles.pillLabel, { color: theme.white }]}>
                Account Created!
              </ThemedText>
            </View>
            <View style={styles.message}>
              <ThemedText
                accessibilityRole="header"
                style={[styles.title, { color: theme.black }]}
              >
                Welcome to Green Leaf!
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: theme.gray3 }]}>
                Your farm account is ready. Let&apos;s set up your farm profile next.
              </ThemedText>
            </View>
            <WelcomeDecoration variant="farm" />
          </View>
          <View
            style={[
              styles.nextSteps,
              { backgroundColor: theme.successTint, borderColor: theme.primary },
            ]}
          >
            <ThemedText style={[styles.nextStepsTitle, { color: theme.primary }]}>
              What&apos;s next?
            </ThemedText>
            <View style={styles.nextStepList}>
              {NEXT_STEPS.map((step) => (
                <View key={step.label} style={styles.nextStep}>
                  <View
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  >
                    {step.icon}
                  </View>
                  <ThemedText style={[styles.nextStepLabel, { color: theme.gray1 }]}>
                    {step.label}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.actions}>
            <Button label="SET UP MY FARM →" onPress={setUpFarm} />
          </View>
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
  body: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.four,
    paddingVertical: Spacing.five,
  },
  illustration: {
    width: Sizes.welcomeIllustration,
    height: Sizes.welcomeIllustration,
    borderRadius: Sizes.welcomeIllustration / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
  },
  pill: {
    padding: Spacing.two,
    borderRadius: Radii.pill,
  },
  pillLabel: {
    ...Typography.bodySmall,
    fontFamily: undefined,
    fontWeight: '500',
    lineHeight: 22.4,
  },
  message: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    ...Typography.heading5,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.bodyNormal,
    textAlign: 'center',
  },
  nextSteps: {
    width: '100%',
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radii.callout,
  },
  nextStepsTitle: {
    ...Typography.bodySmallBold,
  },
  nextStepList: {
    gap: Spacing.fieldGap,
  },
  nextStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  nextStepLabel: {
    ...Typography.bodySmall,
  },
  actions: {
    width: '100%',
    paddingTop: Spacing.two,
  },
});
