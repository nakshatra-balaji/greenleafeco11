import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import { CheckCheckIcon, SproutWelcomeIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { WelcomeDecoration } from '@/components/welcome-decoration';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';

const BENEFITS = [
  'Browse volunteer opportunities',
  'Verify farm practices and earn badges',
  'Track your tokens and impact',
];

export default function CommunityWelcomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();

  function explore() {
    // Welcome shows only right after sign-up; clearing the flag lets the
    // routing rules open Home.
    // TODO(design): the Community home is not designed; everyone lands on the shared Home.
    auth.finishWelcome();
    router.replace('/home');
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
                { backgroundColor: theme.white, borderColor: theme.borderSubtle },
              ]}
            >
              <SproutWelcomeIcon />
              <View
                style={[
                  styles.checkBadge,
                  { backgroundColor: theme.primary, borderColor: theme.black },
                ]}
              >
                <CheckCheckIcon />
              </View>
            </View>
            <View style={styles.message}>
              <ThemedText
                accessibilityRole="header"
                style={[styles.title, { color: theme.black }]}
              >
                Welcome to Wundergrow!
              </ThemedText>
              <View style={styles.benefits}>
                <ThemedText style={[styles.benefitsIntro, { color: theme.gray3 }]}>
                  As a community member, you can:
                </ThemedText>
                <View style={styles.benefitList}>
                  {BENEFITS.map((benefit) => (
                    <ThemedText key={benefit} style={[styles.benefit, { color: theme.gray1 }]}>
                      • {benefit}
                    </ThemedText>
                  ))}
                </View>
              </View>
            </View>
            <WelcomeDecoration variant="community" />
          </View>
          <View style={styles.actions}>
            <Button label="EXPLORE WUNDERGROW →" onPress={explore} />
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
    paddingVertical: Spacing.four,
  },
  illustration: {
    width: Sizes.welcomeIllustration,
    height: Sizes.welcomeIllustration,
    borderRadius: Sizes.welcomeIllustration / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: Sizes.welcomeBadge,
    height: Sizes.welcomeBadge,
    borderRadius: Sizes.welcomeBadge / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.three,
  },
  title: {
    ...Typography.heading5,
    textAlign: 'center',
  },
  benefits: {
    width: '100%',
    gap: 12,
    paddingHorizontal: Spacing.two,
  },
  benefitsIntro: {
    ...Typography.bodySmallBold,
    fontSize: 15,
    lineHeight: 22.5,
  },
  benefitList: {
    gap: Spacing.two,
    paddingLeft: Spacing.two,
  },
  benefit: {
    ...Typography.bodySmall,
  },
  actions: {
    width: '100%',
    paddingTop: Spacing.two,
  },
});
