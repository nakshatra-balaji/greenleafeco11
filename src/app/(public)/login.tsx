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

import { AlertTriangleIcon, SproutHeroIcon } from '@/components/icons';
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.canvas }]}>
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
            <View style={styles.brand}>
              <View style={[styles.logo, { backgroundColor: theme.white }]}><SproutHeroIcon /></View>
              <ThemedText style={[Typography.homeTitle, { color: theme.forest }]}>Green Leaf</ThemedText>
            </View>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.back}
            >
              <ThemedText style={[styles.backLabel, { color: theme.gray2 }]}>← Back</ThemedText>
            </Pressable>
            <ThemedText
              accessibilityRole="header"
              style={[styles.title, { color: theme.forest }]}
            >
              Login
            </ThemedText>
            <View style={styles.fields}>
              <TextField
                rounded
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
                rounded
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
              <ThemedText style={[styles.loading, { color: theme.gray2 }]}>
                Loading…
              </ThemedText>
            ) : null}
            {errorMessage ? (
              <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.error, { backgroundColor: theme.danger }]}>
                <AlertTriangleIcon color={theme.white} />
                <ThemedText style={[Typography.homeSmall, { color: theme.white, flex: 1 }]}>{errorMessage}</ThemedText>
              </View>
            ) : null}
            <View style={styles.forgotRow}>
              <ThemedText
                accessibilityRole="link"
                style={[styles.forgot, { color: theme.primary }]}
              >
                Forgot password?
              </ThemedText>
            </View>
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" accessibilityLabel="Log In" accessibilityState={{ disabled: loading }} disabled={loading} onPress={handleSignIn} style={[styles.loginButton, { backgroundColor: theme.primary, opacity: loading ? 0.6 : 1 }]}>
                <ThemedText style={[Typography.homeButton, { color: theme.white }]}>Log In</ThemedText>
              </Pressable>
              <View style={styles.signUpRow}>
                <ThemedText style={[styles.signUpPrompt, { color: theme.gray2 }]}>
                  New to Green Leaf?
                </ThemedText>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Sign up"
                  hitSlop={Spacing.two}
                  style={{ minHeight: 48, justifyContent: 'center' }}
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
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  logo: { width: 36, height: 36, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  loginButton: { width: '100%', minHeight: 56, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  error: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 100, padding: 16 },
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
  fields: {
    width: '100%',
    gap: 18,
  },
  loading: {
    ...Typography.homeSmall,
  },
  forgotRow: {
    width: '100%',
    alignItems: 'flex-end',
  },
  forgot: {
    ...Typography.homeSmall,
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    gap: 14,
    paddingTop: Spacing.two,
  },
  signUpRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  signUpPrompt: {
    ...Typography.homeSmall,
  },
  signUpLink: {
    ...Typography.homeSmall,
  },
});
