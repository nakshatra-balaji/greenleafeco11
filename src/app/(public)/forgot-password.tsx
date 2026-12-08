import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmSetupHeader } from '@/components/farm-setup-header';
import { AlertTriangleIcon } from '@/components/icons';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { FarmColors } from '@/constants/farm-theme';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { requestPasswordReset } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import { emailError } from '@/utils/account-validation';

/**
 * Forgot password (api.md §3.1): emails a link for setting a new password. The
 * confirmation reads the same whether or not the address has an account, so
 * the screen can't be used to find out who has one. Not designed yet; it
 * follows the login screen. TODO(design).
 */
export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const invalidEmail = emailError(email);
  const canSend = !loading && !invalidEmail;
  const validation: FieldValidation =
    invalidEmail && touched ? { status: 'error', message: invalidEmail } : { status: 'none' };

  async function handleSend() {
    if (!canSend) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      await requestPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: FarmColors.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={styles.content}>
            <FarmSetupHeader />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
              style={styles.back}
            >
              <ThemedText style={[styles.backLabel, { color: theme.gray2 }]}>← Back</ThemedText>
            </Pressable>
            {sentTo ? (
              <>
                <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.forest }]}>
                  Check your email
                </ThemedText>
                <ThemedText style={[styles.body, { color: theme.gray2 }]}>
                  If there&apos;s an account for {sentTo}, we&apos;ve sent it a link to choose a new
                  password. The link works once, within 24 hours. Check your spam folder if it
                  doesn&apos;t arrive in a few minutes.
                </ThemedText>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Back to log in"
                    onPress={() => router.replace('/login')}
                    style={[styles.button, { backgroundColor: FarmColors.primary }]}
                  >
                    <ThemedText style={[Typography.homeButton, { color: theme.white }]}>
                      Back to log in
                    </ThemedText>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.forest }]}>
                  Reset your password
                </ThemedText>
                <ThemedText style={[styles.body, { color: theme.gray2 }]}>
                  Enter the email address you use to log in, and we&apos;ll send you a link to
                  choose a new password.
                </ThemedText>
                <TextField
                  rounded
                  autoComplete="email"
                  editable={!loading}
                  icon="mail"
                  keyboardType="email-address"
                  label="Email Address"
                  onBlur={() => setTouched(true)}
                  onChangeText={setEmail}
                  placeholder="e.g. maria@farm.com"
                  textContentType="emailAddress"
                  validation={validation}
                  value={email}
                />
                {loading ? (
                  <ThemedText style={[styles.body, { color: theme.gray2 }]}>Loading…</ThemedText>
                ) : null}
                {errorMessage ? (
                  <View
                    accessible
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={[styles.error, { backgroundColor: theme.danger }]}
                  >
                    <AlertTriangleIcon color={theme.white} />
                    <ThemedText style={[Typography.homeSmall, { color: theme.white, flex: 1 }]}>
                      {errorMessage}
                    </ThemedText>
                  </View>
                ) : null}
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send reset link"
                    accessibilityState={{ disabled: !canSend }}
                    disabled={!canSend}
                    onPress={handleSend}
                    style={[
                      styles.button,
                      { backgroundColor: canSend ? FarmColors.primary : theme.gray5 },
                    ]}
                  >
                    <ThemedText
                      style={[Typography.homeButton, { color: canSend ? theme.white : theme.gray2 }]}
                    >
                      Send reset link
                    </ThemedText>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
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
    gap: 24,
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    minHeight: 48,
    justifyContent: 'center',
  },
  backLabel: {
    ...Typography.homeSmall,
  },
  title: {
    ...Typography.heading4,
  },
  body: {
    ...Typography.homeSmall,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 100,
    padding: 16,
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  button: {
    width: '100%',
    minHeight: 56,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
