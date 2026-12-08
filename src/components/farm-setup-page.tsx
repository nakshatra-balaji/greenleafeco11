import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmSetupNavigation } from '@/components/farm-navigation';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { SetupSteps } from '@/components/setup-steps';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';

type Props = {
  step: number;
  title: string;
  subtitle: string;
  children: ReactNode;
  error?: string | null;
  busy?: boolean;
  disabled?: boolean;
  onBack: () => void;
  onNext: () => void;
  nextLabel?: string;
};

export function FarmSetupPage({ step, title, subtitle, children, error, busy, disabled, onBack, onNext, nextLabel = 'Next Step →' }: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Wundergrow.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={setupPage.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <View style={setupPage.content}>
            <SetupSteps current={step} />
            <View style={setupPage.intro}>
              <ThemedText accessibilityRole="header" style={setupPage.title}>{title}</ThemedText>
              <ThemedText style={setupPage.subtitle}>{subtitle}</ThemedText>
            </View>
            {children}
            {error ? <ErrorBanner message={error} /> : null}
            {busy ? <ThemedText accessibilityLiveRegion="polite" style={setupPage.status}>Saving…</ThemedText> : null}
            <View style={setupPage.footer}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" style={setupPage.back} disabled={busy} onPress={onBack}>
                <ThemedText style={setupPage.backLabel}>Back</ThemedText>
              </Pressable>
              <Button wundergrow="small" label={setupNextText(nextLabel)} accessibilityLabel={nextLabel} fullWidth={false} disabled={busy || disabled} onPress={onNext} />
            </View>
          </View>
        </ScrollView>
        <FarmSetupNavigation />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** The frames' "Next step"; other labels keep the app's wording. */
export function setupNextText(label: string) {
  return label === 'Next Step →' ? 'Next step' : label;
}

/** The setup steps' layout (Figma setup-step frames), shared with Contact. */
export const setupPage = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 20, paddingTop: 70, paddingBottom: 30 },
  content: { width: '100%', maxWidth: Sizes.maxAuthWidth, gap: 25 },
  intro: { gap: 4 },
  title: { ...WundergrowType.h2, color: Wundergrow.forest },
  subtitle: { ...WundergrowType.body, color: Wundergrow.darkGray },
  fields: { gap: WundergrowLayout.pageGap },
  status: { ...WundergrowType.small, color: Wundergrow.darkGray },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between', paddingTop: 16, paddingBottom: 8 },
  back: { minHeight: 51, paddingHorizontal: 16, justifyContent: 'center' },
  backLabel: { ...WundergrowType.smallButton, color: Wundergrow.forest },
});
