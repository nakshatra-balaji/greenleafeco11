import { FarmSetupNavigation } from '@/components/farm-navigation';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmBrandLeaf } from '@/components/farm-setup-header';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { WgVerifyIcon } from '@/components/wundergrow-icons';
import { Sizes, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';

// The first step is the one the farm is on next (Figma register-success).
const NEXT_STEPS = ['Add your farm details', 'Preview your public farm profile', 'Explore your dashboard'];

export default function FarmWelcomeScreen() {
  const router = useRouter();
  const auth = useAuth();

  function setUpFarm() {
    // Welcome shows only right after sign-up; clearing the flag keeps the farm
    // on the Contact step until its farm exists.
    auth.finishWelcome();
    router.replace('/contact');
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <View style={styles.body}>
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              style={styles.illustration}
            >
              <FarmBrandLeaf large />
            </View>
            {/* TODO(design): the frame has no "Account Created!" note; the app's is kept. */}
            <View style={styles.pill}>
              <ThemedText style={styles.pillLabel}>Account Created!</ThemedText>
            </View>
            <View style={styles.message}>
              {/* The frame sets the logo after "Welcome to"; the heading keeps it as text. */}
              <ThemedText accessibilityRole="header" style={styles.title}>
                Welcome to wundergrow
              </ThemedText>
              <ThemedText style={styles.subtitle}>
                Your farm account is ready. Let&apos;s set up your farm profile next.
              </ThemedText>
            </View>
          </View>
          <View style={styles.nextSteps}>
            <ThemedText style={styles.nextStepsTitle}>Up Next:</ThemedText>
            <View style={styles.nextStepList}>
              {NEXT_STEPS.map((label, index) => (
                <View key={label} style={styles.nextStep}>
                  <WgVerifyIcon done={index === 0} />
                  <ThemedText style={styles.nextStepLabel}>{label}</ThemedText>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.actions}>
            <Button wundergrow label="Set up my farm" accessibilityLabel="SET UP MY FARM →" onPress={setUpFarm} />
          </View>
        </View>
      </ScrollView>
      <FarmSetupNavigation />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Wundergrow.canvas },
  scrollContent: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 20, paddingTop: 70, paddingBottom: 30 },
  content: { width: '100%', maxWidth: Sizes.maxAuthWidth, gap: 25 },
  body: { width: '100%', alignItems: 'center', gap: 24, paddingVertical: 32 },
  illustration: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center' },
  // White on leaf is 5.39:1.
  pill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: WundergrowLayout.controlRadius, backgroundColor: Wundergrow.leaf },
  pillLabel: { ...WundergrowType.small, color: Wundergrow.white },
  message: { width: '100%', alignItems: 'center', gap: 24 },
  title: { ...WundergrowType.h3, color: Wundergrow.forest, textAlign: 'center' },
  subtitle: { ...WundergrowType.body, color: Wundergrow.darkGray, textAlign: 'center' },
  // The frame's 8px corner is not a guide radius; kept as drawn.
  nextSteps: { width: '100%', gap: 16, padding: WundergrowLayout.cardPadding, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: 8, backgroundColor: Wundergrow.white },
  nextStepsTitle: { ...WundergrowType.subheading, color: Wundergrow.forest },
  nextStepList: { gap: WundergrowLayout.fieldGap },
  nextStep: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nextStepLabel: { ...WundergrowType.small, color: Wundergrow.forest, flex: 1 },
  actions: { width: '100%', paddingTop: 8 },
});
