import { FarmColors } from '@/constants/farm-theme';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmSetupNavigation } from '@/components/farm-navigation';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { SetupSteps } from '@/components/setup-steps';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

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
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: FarmColors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <View style={styles.content}>
            <FarmSetupHeader />
            <SetupSteps current={step} />
            <View style={{ gap: Spacing.one }}>
              <ThemedText accessibilityRole="header" style={{ ...Typography.heading5, color: theme.forest }}>{title}</ThemedText>
              <ThemedText style={{ ...Typography.homeSmall, color: theme.gray3 }}>{subtitle}</ThemedText>
            </View>
            {children}
            {error ? <ErrorBanner message={error} /> : null}
            {busy ? <ThemedText accessibilityLiveRegion="polite">Saving…</ThemedText> : null}
            <View style={styles.footer}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" style={{ minHeight: 48, justifyContent: 'center' }} disabled={busy} onPress={onBack}>
                <ThemedText style={{ ...Typography.homeSmallBold, color: theme.gray3 }}>← Back</ThemedText>
              </Pressable>
              <Button rounded color={FarmColors.primary} label={nextLabel} fullWidth={false} disabled={busy || disabled} onPress={onNext} />
            </View>
          </View>
        </ScrollView>
        <FarmSetupNavigation />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', padding: Spacing.four },
  content: { width: '100%', maxWidth: Sizes.maxAuthWidth, gap: Spacing.stack },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.four, paddingBottom: Spacing.two },
});
