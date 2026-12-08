import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FarmSetupHeader } from '@/components/farm-setup-header';
import { AlertTriangleIcon } from '@/components/icons';
import { TextField, type FieldValidation } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { FarmColors } from '@/constants/farm-theme';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { finishPasswordReset, openPasswordReset } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import { validateAccountFields } from '@/utils/account-validation';

type PasswordField = 'password' | 'confirmPassword';

// The one-time code from the reset email's link:
// /reset-password?token_hash=…&type=recovery (supabase/templates/recovery.html).
function readTokenHash(params: { token_hash?: string | string[]; type?: string | string[] }) {
  const tokenHash = typeof params.token_hash === 'string' ? params.token_hash.trim() : '';
  const type = typeof params.type === 'string' ? params.type : 'recovery';
  return tokenHash && type === 'recovery' ? tokenHash : null;
}

/**
 * Set a new password (api.md §3.1). Opening the reset link signs the person in
 * with its one-time code, and the routing rules hold them here until they save
 * a new password, then open their home. Not designed yet; it follows the login
 * screen. TODO(design).
 */
export default function ResetPasswordScreen() {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const params = useLocalSearchParams<{ token_hash?: string; type?: string }>();
  const [tokenHash] = useState(() => readTokenHash(params));
  const opening = useRef(false);

  const [openFailed, setOpenFailed] = useState(false);
  const [fields, setFields] = useState({ password: '', confirmPassword: '' });
  // A field shows its error only after the person has left it.
  const [touched, setTouched] = useState<Partial<Record<PasswordField, boolean>>>({});
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pending = auth.status === 'signedIn' && auth.passwordResetPending;
  const email = auth.session?.user?.email ?? '';

  useEffect(() => {
    if (pending || !tokenHash || opening.current || auth.status !== 'signedOut') {
      return;
    }

    opening.current = true;
    // Signing in reloads the signed-in state; this screen then shows the form.
    openPasswordReset(tokenHash).catch(() => setOpenFailed(true));
  }, [auth.status, pending, tokenHash]);

  const fieldErrors = validateAccountFields({ name: auth.profile?.name ?? '', email, ...fields });
  const formValid = !fieldErrors.password && !fieldErrors.confirmPassword;

  function validationFor(field: PasswordField): FieldValidation {
    const message = fieldErrors[field];

    if (message && touched[field]) {
      return { status: 'error', message };
    }

    return message ? { status: 'none' } : { status: 'success' };
  }

  async function handleSave() {
    if (!formValid || loading) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      await finishPasswordReset(fields.password);
      // The routing rules open the person's home.
      auth.clearPasswordReset();
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
      setLoading(false);
    }
  }

  const canSave = formValid && !loading;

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
            <ThemedText accessibilityRole="header" style={[styles.title, { color: theme.forest }]}>
              Choose a new password
            </ThemedText>
            {pending ? (
              <>
                <TextField
                  rounded
                  icon="mail"
                  label="Email Address"
                  locked
                  onChangeText={() => {}}
                  placeholder=""
                  value={email}
                />
                <TextField
                  rounded
                  autoComplete="new-password"
                  editable={!loading}
                  icon="user-key"
                  label="New Password"
                  onBlur={() => setTouched((current) => ({ ...current, password: true }))}
                  onChangeText={(text) => setFields((current) => ({ ...current, password: text }))}
                  placeholder="Minimum 8 characters"
                  secureTextEntry
                  showPasswordToggle
                  textContentType="newPassword"
                  validation={validationFor('password')}
                  value={fields.password}
                />
                <TextField
                  rounded
                  autoComplete="new-password"
                  editable={!loading}
                  icon="user-key"
                  label="Confirm Password"
                  onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
                  onChangeText={(text) =>
                    setFields((current) => ({ ...current, confirmPassword: text }))
                  }
                  placeholder="Repeat your new password"
                  secureTextEntry
                  showPasswordToggle
                  textContentType="newPassword"
                  validation={validationFor('confirmPassword')}
                  value={fields.confirmPassword}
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
                    accessibilityLabel="Save password"
                    accessibilityState={{ disabled: !canSave }}
                    disabled={!canSave}
                    onPress={handleSave}
                    style={[
                      styles.button,
                      { backgroundColor: canSave ? FarmColors.primary : theme.gray5 },
                    ]}
                  >
                    <ThemedText
                      style={[Typography.homeButton, { color: canSave ? theme.white : theme.gray2 }]}
                    >
                      Save password
                    </ThemedText>
                  </Pressable>
                </View>
                <ThemedText style={[styles.body, { color: theme.gray2 }]}>
                  Saving signs you out on your other devices.
                </ThemedText>
              </>
            ) : tokenHash && !openFailed ? (
              <ThemedText style={[styles.body, { color: theme.gray2 }]}>Loading…</ThemedText>
            ) : (
              <>
                <View
                  accessible
                  accessibilityRole="alert"
                  style={[styles.error, { backgroundColor: theme.danger }]}
                >
                  <AlertTriangleIcon color={theme.white} />
                  <ThemedText style={[Typography.homeSmall, { color: theme.white, flex: 1 }]}>
                    This reset link is invalid or has expired.
                  </ThemedText>
                </View>
                <ThemedText style={[styles.body, { color: theme.gray2 }]}>
                  Each link works once, within 24 hours. Ask for a new one to try again.
                </ThemedText>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send a new link"
                    onPress={() => router.replace('/forgot-password')}
                    style={[styles.button, { backgroundColor: FarmColors.primary }]}
                  >
                    <ThemedText style={[Typography.homeButton, { color: theme.white }]}>
                      Send a new link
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
