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

import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signIn, signOut } from '@/services/auth-service';
import { isAppError, mapError } from '@/services/errors';
import { getCurrentProfile } from '@/services/profile-service';

export default function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignIn() {
    setLoading(true);
    setErrorMessage(null);

    try {
      await signIn({ email: email.trim(), password });

      // A login without a profile can't use the app, so sign it straight back
      // out. Otherwise the routing rules open the role's home.
      try {
        await getCurrentProfile();
      } catch (profileError) {
        try {
          await signOut();
        } catch {
          // Keep the profile error for the form.
        }
        throw profileError;
      }
    } catch (error) {
      const appError = isAppError(error) ? error : mapError(error);
      setErrorMessage(appError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.white }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <BrandHeader />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.back}
            >
              <ThemedText style={[styles.backLabel, { color: theme.gray3 }]}>← Back</ThemedText>
            </Pressable>
            <ThemedText
              accessibilityRole="header"
              style={[styles.title, { color: theme.primary }]}
            >
              Login
            </ThemedText>
            <View style={styles.fields}>
              <TextField
                autoComplete="email"
                editable={!loading}
                error={errorMessage !== null}
                icon="mail"
                keyboardType="email-address"
                label="Email Address"
                onChangeText={setEmail}
                placeholder="e.g. maria@farm.com"
                textContentType="emailAddress"
                value={email}
              />
              <TextField
                autoComplete="password"
                editable={!loading}
                error={errorMessage !== null}
                icon="user-key"
                label="Password"
                onChangeText={setPassword}
                placeholder="Enter your password"
                secureTextEntry
                showPasswordToggle
                textContentType="password"
                value={password}
              />
            </View>
            {loading ? (
              <ThemedText style={[styles.loading, { color: theme.gray3 }]}>
                Loading…
              </ThemedText>
            ) : null}
            {errorMessage ? <ErrorBanner message={errorMessage} /> : null}
            <View style={styles.forgotRow}>
              <ThemedText
                accessibilityRole="link"
                style={[styles.forgot, { color: theme.primary }]}
              >
                Forgot password?
              </ThemedText>
            </View>
            <View style={styles.actions}>
              <Button disabled={loading} label="LOG IN" onPress={handleSignIn} />
              <View style={styles.signUpRow}>
                <ThemedText style={[styles.signUpPrompt, { color: theme.gray3 }]}>
                  New to Green Leaf?
                </ThemedText>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Sign up"
                  hitSlop={Spacing.two}
                  onPress={() => router.replace('/')}
                >
                  <ThemedText style={[styles.signUpLink, { color: theme.primary }]}>
                    Sign up
                  </ThemedText>
                </Pressable>
              </View>
            </View>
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
    ...Typography.heading3,
  },
  fields: {
    width: '100%',
    gap: Spacing.three,
  },
  loading: {
    ...Typography.bodySmall,
  },
  forgotRow: {
    width: '100%',
    alignItems: 'flex-end',
  },
  forgot: {
    ...Typography.bodySmallBold,
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
    paddingTop: Spacing.two,
  },
  signUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  signUpPrompt: {
    ...Typography.bodySmall,
  },
  signUpLink: {
    ...Typography.bodySmallBold,
  },
});
